import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { channel, log, profile, setStep, updateVideo, video } from "../core/db";
import { videoDir } from "../core/paths";
import { mediaDuration, speak } from "../providers/voice";
import { MAP_CREDIT, MAP_SCREEN, drawMap, sameName } from "../providers/map";
import { photos } from "../providers/photos";
import { aiImage, stockVideo } from "../providers/visuals";
import { notify } from "../core/notify";
import { approve } from "../publish/schedule";
import { cleanTags } from "./plan";
import { asEmphasis, pickTopic, usableStyles, writeScript } from "./script";
import { pickMusic, rasterize, renderVideo } from "./render";
import { checkVideo } from "./quality";
import { watchVideo } from "./watch";
import type { Profile, Review, Script, TimedScene, Video } from "../core/types";

const hash = (...p: unknown[]) => crypto.createHash("sha1").update(JSON.stringify(p)).digest("hex").slice(0, 16);

/** Bir videoyu baştan sona üretir. Ara dosyalar içeriğe göre adlandırılır: yarıda kalan üretim
 *  kaldığı yerden sürer, "şunu değiştir" isteğinde yalnız değişen sahneler yeniden üretilir. */
export async function produce(id: number): Promise<void> {
  let v = video(id);
  if (!v) return;
  const ch = profile(v);
  const dir = videoDir(id);

  if (!v.topic || !v.angle) {
    setStep(id, "fikir");
    if (v.topic) updateVideo(id, { angle: "Konunun en şaşırtıcı yanı" });
    else {
      const t = await pickTopic(ch, v);
      updateVideo(id, t);
      log("bilgi", `Konu seçildi: ${t.topic}`, id);
    }
    v = video(id)!;
  }

  if (!v.script || v.revision) {
    setStep(id, "senaryo");
    const { script, notes } = await writeScript(ch, v);
    updateVideo(id, {
      script, notes, revision: null, title: script.title, description: script.description,
      hashtags: script.hashtags.map((h) => h.replace(/[#\s]/g, "")).filter(Boolean), x_text: script.x_text, ...(v.tags.length ? {} : { tags: cleanTags(script.tags ?? []) }),
    });
    log("bilgi", `Senaryo hazır: ${script.title}`, id);
    v = video(id)!;
  }
  const script = v.script!;
  const notes = v.notes.filter((n) => !n.startsWith("Üretim:"));

  setStep(id, "ses");
  const voices = await speak(ch, script.scenes.map((s) => ({
    text: s.narration, base: path.join(dir, `ses-${hash(ch.voice_provider, ch.voice_name, s.narration)}`),
  })));

  setStep(id, "gorseller");
  const scenes: TimedScene[] = script.scenes.map((s, i) => ({ ...s, audio: voices[i].file, duration: voices[i].duration, words: voices[i].words, asset: null, asset_kind: null, asset_seconds: null, credit: null }));
  const fallback = (i: number, why: string) => {
    notes.push(`Üretim: Sahne ${i + 1} görseli alınamadı, yazılı sahne kullanıldı (${why})`);
    scenes[i] = { ...scenes[i], ...asEmphasis(script.scenes[i]) };
  };
  await addFootage(ch, dir, scenes, fallback);
  await addPhotos(dir, scenes, fallback);
  await addMaps(ch, dir, scenes, notes, fallback);

  setStep(id, "kurgu");
  const { final, thumb } = await renderVideo(
    { scenes, hook: script.hook, accent: ch.accent, theme: ch.theme, seed: id, channel: ch.name, music: pickMusic(id), musicVolume: ch.music_volume }, dir);

  setStep(id, "kontrol");
  const q = await checkVideo(final, ch, script.scenes.map((s, i) => ({ text: s.narration, heard: voices[i].heard })));
  let review: Review | null = null, fix = "";
  try {
    ({ fix, ...review } = await watchVideo(final, v, scenes, usableStyles(ch).join(", "), notes.filter((n) => n.startsWith("Üretim:"))));
  } catch (e) { notes.push(`Üretim: Son izleme yapılamadı, videoyu dikkatle izleyin (${(e as Error).message.slice(0, 160)})`); }
  notes.push(...q.warnings.map((w) => `Üretim: ${w}`), ...q.errors.map((w) => `Üretim: SORUN: ${w}`), ...(review?.defects ?? []).map((d) => `Üretim: Son izleme: ${d}`));
  let made: Made = {
    fields: { script, title: v.title, description: v.description, hashtags: v.hashtags, x_text: v.x_text, notes, review, duration: q.duration }, errors: q.errors,
    credits: { credits: [...new Set(scenes.map((s) => s.credit).filter((c) => c !== null))], aiImages: scenes.some((s) => s.visual === "gorsel" && Boolean(s.asset)) },
  };
  const first = path.join(dir, "ilk-hal.json"), files = [final, thumb].map((f) => [f, path.join(dir, `ilk-${path.basename(f)}`)] as const);
  if (fix && !v.repaired && faults(review)) {
    for (const [f, copy] of files) fs.copyFileSync(f, copy);
    fs.writeFileSync(first, JSON.stringify(made));
    updateVideo(id, { revision: fix, repaired: 1 });
    log("bilgi", `Son izlemede eksik bulundu, düzeltiliyor: ${fix.slice(0, 160)}`, id);
    return produce(id);
  }
  if (v.repaired && fs.existsSync(first)) {
    const before = JSON.parse(fs.readFileSync(first, "utf8")) as Made;
    // Düzeltme bir sahneyi iyileştirirken başkasını bozabilir; kusuru az olan hâl kalır.
    if (faults(before.fields.review) < faults(review)) {
      for (const [f, copy] of files) fs.renameSync(copy, f);
      made = before;
      made.fields.notes.push("Üretim: Otomatik düzeltme daha iyi olmadı, videonun ilk hâli korundu");
      log("bilgi", "Düzeltme daha iyi olmadı, ilk hâl korundu", id);
    }
    for (const f of [first, ...files.map(([, copy]) => copy)]) fs.rmSync(f, { force: true });
  }
  fs.writeFileSync(path.join(dir, "kunye.json"), JSON.stringify(made.credits));
  updateVideo(id, { ...made.fields, status: "onay_bekliyor", step: null, file: path.basename(final), thumb: path.basename(thumb), error: null });
  log("bilgi", `Video hazır (${made.fields.duration.toFixed(0)} sn)`, id);

  const { title } = made.fields;
  if (!channel(ch.id).auto_publish) { await notify("Video onayını bekliyor", title); return; }
  // Otomatik paylaşım açıkken bile sorunlu video insan onayına kalır.
  if (made.errors.length || !made.fields.review || faults(made.fields.review) || made.fields.notes.some((n) => n.startsWith("DOĞRULUK"))) {
    log("uyari", "Kalite kontrolde sorun bulundu, otomatik paylaşılmadı; onayınızı bekliyor", id);
    await notify("Video kontrolden geçemedi, onayını bekliyor", title);
  } else if (!channel(ch.id).platforms.length) {
    log("uyari", "Kanalda paylaşılacak yer seçili değil, video onayınızı bekliyor", id);
    await notify("Video onayını bekliyor", title);
  } else approve(id);
}

interface Made { fields: Pick<Video, "title" | "description" | "hashtags" | "x_text" | "notes" | "review"> & { script: Script; duration: number }; errors: string[]; credits: { credits: string[]; aiImages: boolean } }
const faults = (r: Review | null) => (r ? r.defects.length + r.requirements.filter((x) => !x.ok).length : 0);
const readMeta = (file: string) => { try { return JSON.parse(fs.readFileSync(`${file}.json`, "utf8")); } catch { return null; } };
type Fallback = (i: number, why: string) => void;

/** Stok video ve yapay zeka görseli. */
async function addFootage(ch: Profile, dir: string, scenes: TimedScene[], fallback: Fallback) {
  const used = new Set<number | string>();
  for (const [i, s] of scenes.entries()) {
    if (s.visual !== "stok" && s.visual !== "gorsel") continue;
    const file = path.join(dir, `gorsel-${hash(s.visual, s.visual === "stok" ? [i, s.search_query] : [s.image_prompt, ch.image_service])}${s.visual === "stok" ? ".mp4" : ".jpg"}`);
    try {
      let a = readMeta(file);
      if (!a) fs.writeFileSync(`${file}.json`, JSON.stringify(a = s.visual === "stok" ? await stockVideo(s.search_query, s.duration + 0.6, file, used) : await aiImage(s.image_prompt, file, ch.image_service)));
      // Önceki üretimden kalan klip de sayılır; değişen sahne aynı klibi yeniden seçmesin.
      if (a.id) used.add(a.id);
      Object.assign(s, { asset: file, asset_kind: a.kind, asset_seconds: a.kind === "video" ? await mediaDuration(file) : null, credit: a.credit });
    } catch (e) { fallback(i, (e as Error).message); }
  }
}

/** Arşiv fotoğrafları tek seferde seçilir ki aynı kare iki sahneye düşmesin. */
async function addPhotos(dir: string, scenes: TimedScene[], fallback: Fallback) {
  const seen = new Map<string, number>();
  const jobs = scenes.flatMap((s, i) => {
    if (s.visual !== "foto") return [];
    const nth = seen.get(s.search_query) ?? 0;
    seen.set(s.search_query, nth + 1);
    return [{ i, s, file: path.join(dir, `gorsel-${hash("foto", s.search_query, s.alt_query, nth)}.jpg`) }];
  });
  const missing = jobs.filter((j) => !readMeta(j.file));
  // Bu videoda daha önce kullanılan kareler, sahnesi değişse de yeniden seçilmez.
  const old = fs.readdirSync(dir).filter((f) => /^gorsel-.*\.jpg\.json$/.test(f)).map((f) => ({ file: path.join(dir, f.slice(0, -5)), meta: readMeta(path.join(dir, f.slice(0, -5))) })).filter((x) => x.meta?.focus);
  const before = new Set(old.map((x) => String(x.meta.id)));
  const found = missing.length ? await photos(missing.map(({ s, file }) => ({ file, query: s.search_query, alt: s.alt_query ?? "", narration: s.narration, headline: s.headline })), before) : new Map();
  const shown = new Set(jobs.map((j) => readMeta(j.file)?.id).filter(Boolean));
  for (const { i, s, file: own } of jobs) {
    const r = found.get(own);
    let file = own;
    if (r instanceof Error) {
      // Düzeltmede arama sözü değişip yenisi bulunamadıysa, aynı şeyin eldeki fotoğrafı yazılı sahneden iyidir.
      const spare = old.find((x) => !shown.has(x.meta.id) && x.meta.query && (sameName(s.search_query, x.meta.query) || sameName(x.meta.query, s.search_query)));
      if (!spare) { fallback(i, r.message); continue; }
      file = spare.file;
      shown.add(spare.meta.id);
    } else if (r) fs.writeFileSync(`${file}.json`, JSON.stringify({ ...r, query: `${s.search_query} ${s.alt_query ?? ""}`.trim() }));
    const a = readMeta(file);
    const scale = Math.max(1080 / a.width, 1920 / a.height);
    // Taşan kenarda konunun ekranın ortasına (dikeyde biraz üstüne) gelmesini sağlayan kaydırma yüzdesi.
    const shift = (size: number, view: number, f: number, target: number) => { const over = size * scale - view; return over < 1 ? 50 : Math.round(Math.min(100, Math.max(0, ((f / 100) * size * scale - view * target) / over * 100))); };
    const y = shift(a.height, 1920, a.focus[1], 0.45), framed = scale > 1.6 || a.width / a.height > 1.9;
    // Konunun ekranda düştüğü yükseklik; yazının durduğu üst bölgeye giriyorsa yazı alta alınır.
    const seen = (a.focus[1] / 100) * a.height * scale - (y / 100) * Math.max(0, a.height * scale - 1920);
    Object.assign(s, { asset: file, asset_kind: "image", credit: a.credit, screen_credit: a.screen, focus: [shift(a.width, 1080, a.focus[0], 0.5), y], framed, title_low: !framed && seen < 720 });
  }
}

async function addMaps(ch: Profile, dir: string, scenes: TimedScene[], notes: string[], fallback: Fallback) {
  for (const [i, s] of scenes.entries()) {
    if (s.visual !== "harita") continue;
    const file = path.join(dir, `gorsel-${hash("harita2", s.places, s.route, ch.theme)}.jpg`);
    try {
      let a = readMeta(file);
      if (!a) {
        const { svg, map, missing } = await drawMap(s.places ?? [], s.route ?? "yok", ch.theme);
        await rasterize(svg, file);
        fs.writeFileSync(`${file}.json`, JSON.stringify(a = { map, missing }));
      }
      if (a.missing.length) notes.push(`Üretim: Sahne ${i + 1} haritasında konumu doğrulanamayan yer çizilmedi: ${a.missing.join(", ")}`);
      Object.assign(s, { asset: file, map: a.map, credit: MAP_CREDIT, screen_credit: MAP_SCREEN });
    } catch (e) {
      const names = (s.places ?? []).map((p) => p.name);
      if (names.length < 2) { fallback(i, (e as Error).message); continue; }
      notes.push(`Üretim: Sahne ${i + 1} haritası çizilemedi, liste kullanıldı (${(e as Error).message})`);
      Object.assign(s, { visual: "liste", items: names.slice(0, 4).map((label) => ({ label, value: null, display: "" })) });
    }
  }
}
