import { z } from "zod";
import { askClaude } from "../providers/claude";
import { atomic, createVideo, db, log, parts, profile, series, topic, updateSeries, updateVideo } from "../core/db";
import { normalize } from "../core/turkish";
import { TemporaryError } from "../core/errors";
import { notify } from "../core/notify";
import type { Given, Profile, Series, Video } from "../core/types";

export const MAX_PARTS = 10;
/** Bir isteğin tek video için söylediği her şey. */
const wishFields = {
  requirements: z.array(z.string()).describe("Yalnız bu video için söylenen, bitmiş videoda görülebilir veya duyulabilir şartlar; her biri tek ve kısa cümle. Hiçbirini atlama, sayı sınırı yok. scenes alanına yazdığın metinleri burada yineleme."),
  min_seconds: z.number().nullable().describe("Kullanıcı bu video için süre söylediyse en azı; tek süre dediyse o sayı; 'en fazla' dediyse null. Sahnelerin süresi değil, videonun süresi. Söylemediyse null"),
  max_seconds: z.number().nullable().describe("Söylenen sürenin en çoğu; tek süre dediyse o sayı; 'en az' dediyse null. Söylemediyse null"),
  scenes: z.array(z.object({
    narration: z.string().describe("Hazır seslendirme metni, harfi harfine ve tırnaksız. Verilmediyse boş"),
    texts: z.array(z.string()).describe("Hazır ekran yazıları, harfi harfine. Verilmediyse boş liste"),
    visual: z.string().describe("Bu sahne için istenen görüntü ve hareket, kısaca. Verilmediyse boş"),
  })).describe("YALNIZ kullanıcı videonun BÜTÜN sahnelerini baştan sona sırayla yazıp okunacak metni veya ekran yazılarını verdiyse. Metni kopyala, düzeltme ve kısaltma. Yalnız bir iki söz veya yazı istediyse, ya da konuyu tarif ettiyse boş liste; istediği sözleri tırnak içinde requirements alanına yaz"),
};
const planSchema = z.object({
  name: z.string().describe("Serinin kısa adı, 2-5 kelime, tırnaksız"),
  parts: z.array(z.object({
    topic: z.string().describe("Bu videonun tek cümlelik net konusu"),
    angle: z.string().describe("Neden izlenir: merak açısı, tek cümle"),
    ...wishFields,
  })).min(1).max(MAX_PARTS),
  requirements: z.array(z.string()).describe("Kullanıcının bütün videolar için söylediği, bitmiş videoda görülebilir veya duyulabilir şartlar. Her biri tek ve kısa cümle. Hiçbirini atlama, sayı sınırı yok. Bölümde yazdığını burada yineleme."),
  tags: z.array(z.string()).max(5).describe("Panelde gruplamak için 2-4 kısa etiket, küçük harf, # olmadan"),
});

/** Kanal ve konu promptu birlikte; çelişirse dar olan (konu) geçerlidir. */
export const brief = (p: Profile) =>
  `<kanal_promptu>\n${p.prompt}\n</kanal_promptu>\n` + (p.topic_prompt ? `<konu_promptu ad="${p.topic_name}">\n${p.topic_prompt}\n</konu_promptu>\nVideo bu konuya aittir. İki prompt çelişirse konu promptu geçerlidir.\n` : p.topic_name !== "Genel" ? `Video "${p.topic_name}" konusuna aittir.\n` : "");

const clean = (l: string[], max = Infinity) => [...new Set(l.map((x) => x.replace(/^[#\s]+/, "").trim()).filter(Boolean))].slice(0, max);
export const cleanTags = (l: string[]) => clean(l.map((x) => x.toLocaleLowerCase("tr").slice(0, 30)), 6);

type Read = { min_seconds: number | null; max_seconds: number | null; scenes: Given[] };
/** İstenen süreyi üretimin tutturabileceği aralığa çevirir: "30 saniye" → 27-32. */
export function secondsWindow(r: Pick<Read, "min_seconds" | "max_seconds">, usual: Pick<Profile, "min_seconds" | "max_seconds">): { min_seconds: number | null; max_seconds: number | null } {
  const lo = r.min_seconds || null, hi = r.max_seconds || null;
  if (!lo && !hi) return { min_seconds: null, max_seconds: null };
  const fit = (n: number) => Math.round(Math.min(180, Math.max(5, n)));
  if (lo && hi) return hi - lo < lo * 0.12 ? { min_seconds: fit(lo * 0.9), max_seconds: fit(Math.max(hi, lo * 1.05)) } : { min_seconds: fit(Math.min(lo, hi)), max_seconds: fit(Math.max(lo, hi)) };
  return hi ? { min_seconds: fit(Math.min(usual.min_seconds, hi * 0.7)), max_seconds: fit(hi) } : { min_seconds: fit(lo!), max_seconds: fit(Math.max(usual.max_seconds, lo! * 1.3)) };
}
/** Hazır denen metin istekte gerçekten geçmeli. Boş dizi: hepsi birebir. */
export function strayTexts(scenes: Given[], source: string): string[] {
  const all = normalize(source);
  return scenes.flatMap((s) => [s.narration, ...s.texts]).filter((x) => x.trim() && !all.includes(normalize(x)));
}
const readScenes = (l: Given[]): Given[] => l.map((s) => ({ narration: s.narration.trim().replace(/^["“”«]+|["“”»]+$/g, ""), texts: s.texts.map((x) => x.trim()).filter(Boolean), visual: s.visual.trim() })).filter((s) => s.narration || s.texts.length);

/** İsteği okutur; hazır metinleri değiştirerek aktarırsa bir kez uyarır, yine tutmazsa durur. */
async function readWish<T>(o: { schema: z.ZodType<T>; system: string; prompt: string; source: string; scenes: (r: T) => Given[] }): Promise<T> {
  let note = "";
  for (let i = 0; ; i++) {
    const r = await askClaude({ schema: o.schema, effort: "low", system: o.system, prompt: o.prompt + note });
    const stray = strayTexts(o.scenes(r), o.source);
    if (!stray.length) return r;
    if (i) throw new Error(`İstekteki hazır metin birebir okunamadı: ${stray[0].slice(0, 120)}`);
    note = `\n\nÖnceki yanıtında şu metinler istekte harfi harfine geçmiyor; istekteki hâliyle kopyala:\n${stray.map((x) => `- ${x}`).join("\n")}`;
  }
}
const COPY = "- Kullanıcı bütün videoyu sahne sahne yazıp seslendirme metnini veya ekran yazılarını hazır verdiyse scenes alanına harfi harfine kopyala. Videonun tamamını yazmadıysa scenes boş kalır.";

/** Devam bölümü veya değişiklik isteği. `script` verilirse istek o senaryoyu değiştirir. */
export async function readOne(p: Profile, wish: string, script?: string) {
  const r = await readWish({
    schema: z.object({
      topic: z.string().describe("Videonun tek cümlelik net konusu"), angle: z.string().describe("Neden izlenir: merak açısı, tek cümle"), ...wishFields,
      text_change: z.enum(["yok", "bir_kismi", "tamami"]).describe("Hazır videoya göre: istek seslendirmeye ve ekran yazılarına dokunmuyorsa yok, bazı sahneleri değiştiriyorsa bir_kismi, bütün sahneleri yeniden yazıyorsa tamami"),
    }),
    system: `Türkçe dikey kısa video yapan bir ekibin yapım planlayıcısısın. Kanal sahibinin tek bir video için yazdığı isteği okur, söylediklerini eksiksiz ayırırsın.\n${COPY}\n- Şartları kullanıcının sözüne sadık kalarak yaz, yenisini uydurma. Olgu ve sayı uydurma.`,
    prompt: `${script ? `Hazır videonun metni:\n${script}\n\n` : `${brief(p)}\n`}Kanal sahibinin isteği:\n<istek>\n${wish}\n</istek>`,
    source: wish, scenes: (x) => x.scenes,
  });
  return { ...r, requirements: clean(r.requirements), given: readScenes(r.scenes), ...secondsWindow(r, p) };
}

async function split(s: Series) {
  const t = topic(s.topic_id)!, p = profile({ channel_id: t.channel_id, topic_id: t.id });
  const plan = await readWish({
    schema: planSchema, source: `${p.prompt}\n${p.topic_prompt}\n${s.request}`, scenes: (x) => x.parts.flatMap((k) => k.scenes),
    system: `Türkçe dikey kısa video yapan bir ekibin yapım planlayıcısısın. Kanal sahibinin yazdığı isteği okur, kaç ayrı video gerektiğine karar verir ve isteğin şartlarını eksiksiz listelersin.
- Kullanıcı ayrı videolar, bölümler veya sayı belirttiyse tam o kadar bölüm aç. Belirtmediyse tek video yap; tek videoya sığmayacağı açık olan istekleri (ör. bir liste halinde ayrı ayrı konular) bölümlere ayırabilirsin.
- Her bölüm tek başına izlenince de anlaşılır olmalı.
- Şartları kullanıcının sözüne sadık kalarak yaz, yenisini uydurma. Yazım hatalarını düzelt.
${COPY}
- Tek videonun sahneleri ayrı video değildir; sahne sahne yazılmış istek tek bölümdür.
- Bölüm konusuna kullanıcının verdiği ayrıntıları koy; olgu ve sayı uydurma, araştırmayı senarist yapacak.`,
    prompt: `${brief(p)}\nVideo süresi: ${p.min_seconds}-${p.max_seconds} saniye\n\nKanal sahibinin isteği:\n<istek>\n${s.request}\n</istek>`,
  });
  return { ...plan, parts: plan.parts.map((x) => ({ ...x, given: readScenes(x.scenes), ...secondsWindow(x, p) })), name: plan.name.trim().slice(0, 80) || s.name };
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
      const requirements = clean(plan.requirements);
      updateSeries(now.id, { name: plan.name, requirements, plan: "hazir", error: null, attempts: 0 });
      for (const x of plan.parts) createVideo(now.topic_id, x.topic, {
        angle: x.angle, series: now.id, requirements: clean([...requirements, ...x.requirements]), tags: cleanTags(plan.tags), given: x.given, min_seconds: x.min_seconds, max_seconds: x.max_seconds,
      });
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

/** Senarist ve konu seçici için: videonun kendi isteği, serideki yeri ve daha önce anlatılanlar. */
export function seriesContext(v: Video): string {
  const own = v.wish ? `\nKanal sahibinin yalnız bu video için isteği:\n<istek_metni>\n${v.wish}\n</istek_metni>\n` : "";
  return own + inSeries(v);
}
function inSeries(v: Video): string {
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
export const PART_WISH = "Bu bölümde istenen: ";
/** Uzun istek listelerde kısa görünür; tamamı `wish` alanında kalır ve üretim başlarken okunur. */
export const addPart = (s: Series, wish: string, tags?: string[]) =>
  createVideo(s.topic_id, wish.length > 160 ? `${wish.replace(/\s+/g, " ").slice(0, 150).trimEnd()}…` : wish, { series: s.id, wish, requirements: wish ? [...s.requirements, PART_WISH + wish] : s.requirements, tags: tags ?? parts(s.id).at(-1)?.tags ?? [] });
