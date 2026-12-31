import { z } from "zod";
import { askClaude } from "../providers/claude";
import { atomic, createVideo, db, log, parts, profile, series, topic, updateSeries, updateVideo } from "../core/db";
import { TemporaryError } from "../core/errors";
import { notify } from "../core/notify";
import type { Profile, Series, Video } from "../core/types";

export const MAX_PARTS = 10;
const planSchema = z.object({
  name: z.string().describe("Serinin kısa adı, 2-5 kelime, tırnaksız"),
  parts: z.array(z.object({
    topic: z.string().describe("Bu videonun tek cümlelik net konusu"),
    angle: z.string().describe("Neden izlenir: merak açısı, tek cümle"),
    requirements: z.array(z.string()).describe("Kullanıcının yalnız bu video için söylediği şartlar"),
  })).min(1).max(MAX_PARTS),
  requirements: z.array(z.string()).describe("Kullanıcının bütün videolar için söylediği, bitmiş videoda görülebilir şartlar. Her biri tek ve kısa cümle."),
  tags: z.array(z.string()).max(5).describe("Panelde gruplamak için 2-4 kısa etiket, küçük harf, # olmadan"),
});

/** Kanal ve konu promptu birlikte; çelişirse dar olan (konu) geçerlidir. */
export const brief = (p: Profile) =>
  `<kanal_promptu>\n${p.prompt}\n</kanal_promptu>\n` + (p.topic_prompt ? `<konu_promptu ad="${p.topic_name}">\n${p.topic_prompt}\n</konu_promptu>\nVideo bu konuya aittir. İki prompt çelişirse konu promptu geçerlidir.\n` : p.topic_name !== "Genel" ? `Video "${p.topic_name}" konusuna aittir.\n` : "");

const clean = (l: string[], max: number) => [...new Set(l.map((x) => x.replace(/^[#\s]+/, "").trim()).filter(Boolean))].slice(0, max);
export const cleanTags = (l: string[]) => clean(l.map((x) => x.toLocaleLowerCase("tr").slice(0, 30)), 6);

async function split(s: Series) {
  const t = topic(s.topic_id)!, p = profile({ channel_id: t.channel_id, topic_id: t.id });
  const plan = await askClaude({
    schema: planSchema, effort: "low",
    system: `Türkçe dikey kısa video yapan bir ekibin yapım planlayıcısısın. Kanal sahibinin yazdığı isteği okur, kaç ayrı video gerektiğine karar verir ve isteğin şartlarını eksiksiz listelersin.
- Kullanıcı ayrı videolar, bölümler veya sayı belirttiyse tam o kadar bölüm aç. Belirtmediyse tek video yap; tek videoya sığmayacağı açık olan istekleri (ör. bir liste halinde ayrı ayrı konular) bölümlere ayırabilirsin.
- Her bölüm tek başına izlenince de anlaşılır olmalı.
- Şartları kullanıcının sözüne sadık kalarak yaz, yenisini uydurma. Yazım hatalarını düzelt.
- Bölüm konusuna kullanıcının verdiği ayrıntıları koy; olgu ve sayı uydurma, araştırmayı senarist yapacak.`,
    prompt: `${brief(p)}\nVideo süresi: ${p.min_seconds}-${p.max_seconds} saniye\n\nKanal sahibinin isteği:\n<istek>\n${s.request}\n</istek>`,
  });
  return { ...plan, name: plan.name.trim().slice(0, 80) || s.name };
}

/** Sıradaki isteği bölümlere ayırıp üretim sırasına koyar. */
export async function planNext(): Promise<boolean> {
  const row = db().prepare("SELECT id, attempts FROM series WHERE plan = 'bekliyor' AND (retry_at IS NULL OR retry_at <= ?) ORDER BY id LIMIT 1").get(new Date().toISOString()) as { id: number; attempts: number } | undefined;
  if (!row) return false;
  try {
    const plan = await split(series(row.id)!);
    const n = atomic(() => {
      // Plan sürerken istek silinmiş veya başka konuya taşınmış olabilir.
      const now = series(row.id);
      if (now?.plan !== "bekliyor") return 0;
      const requirements = clean(plan.requirements, 12);
      updateSeries(now.id, { name: plan.name, requirements, plan: "hazir", error: null, attempts: 0 });
      for (const x of plan.parts) createVideo(now.topic_id, x.topic, { angle: x.angle, series: now.id, requirements: clean([...requirements, ...x.requirements], 15), tags: cleanTags(plan.tags) });
      return plan.parts.length;
    });
    if (n) log("bilgi", `${plan.name}: istek ${n} videoya ayrıldı`);
  } catch (e) {
    const msg = (e as Error).message, temporary = e instanceof TemporaryError, last = !temporary && row.attempts >= 2, later = new Date(Date.now() + (temporary ? 30 : 2) * 60_000).toISOString();
    updateSeries(row.id, { error: msg, ...(last ? { plan: "hata" } : { attempts: temporary ? row.attempts : row.attempts + 1, retry_at: later }) });
    // Bekleyen öteki istekler de aynı engele takılır; hepsi birlikte bekler, tek bildirim gider.
    if (temporary) db().prepare("UPDATE series SET retry_at = ? WHERE plan = 'bekliyor' AND id <> ? AND (retry_at IS NULL OR retry_at < ?)").run(later, row.id, later);
    log(last ? "hata" : "uyari", last ? `İstek planlanamadı: ${msg}` : `İstek planı bekliyor: ${msg}`);
    if (last || temporary) await notify(last ? "İstek planlanamadı" : "Üretim beklemede", msg);
  }
  return true;
}

/** Senarist ve konu seçici için: videonun serideki yeri ve daha önce anlatılanlar. */
export function seriesContext(v: Video): string {
  const s = v.series_id ? series(v.series_id) : null;
  if (!s) return "";
  const others = parts(s.id).filter((x) => x.id !== v.id && x.status !== "reddedildi");
  const told = others.filter((x) => x.script).map((x) => `Bölüm ${x.part}: ${x.title}\n${x.script!.scenes.map((k) => k.narration).join(" ")}`);
  const coming = others.filter((x) => !x.script && x.topic).map((x) => `Bölüm ${x.part}: ${x.topic}`);
  if (!others.length) return s.request ? `\nKanal sahibinin isteği:\n<istek_metni>\n${s.request}\n</istek_metni>\n` : "";
  return `\nBu video "${s.name}" serisinin ${v.part}. bölümü. Önceki bölümleri izlememiş biri de anlamalı; anlatılmış bilgiyi tekrar etme, başlıkta aynı kalıbı kullanma.\n` +
    (s.request ? `Serinin çıkış isteği (yalnız bu bölüme düşen kısmı uygula):\n<istek_metni>\n${s.request}\n</istek_metni>\n` : "") +
    (told.length ? `Hazır bölümler:\n${told.join("\n\n")}\n` : "") + (coming.length ? `Ayrıca yapılacak bölümler (bunların konusuna girme):\n${coming.join("\n")}\n` : "");
}

/** Tekil video, devamı istenince bir serinin ilk bölümü olur. */
export const continueVideo = (v: Video, wish: string): number => atomic(() => {
  let sid = v.series_id;
  if (!sid) {
    sid = Number(db().prepare("INSERT INTO series (topic_id, name, created_at) VALUES (?, ?, ?)").run(v.topic_id, (v.title || v.topic || "Yeni seri").slice(0, 80), new Date().toISOString()).lastInsertRowid);
    updateVideo(v.id, { series_id: sid, part: 1 });
  }
  return addPart(series(sid)!, wish, v.tags);
});
export const addPart = (s: Series, wish: string, tags?: string[]) =>
  createVideo(s.topic_id, wish, { series: s.id, requirements: wish ? [...s.requirements, `Bu bölümde istenen: ${wish}`] : s.requirements, tags: tags ?? parts(s.id).at(-1)?.tags ?? [] });
