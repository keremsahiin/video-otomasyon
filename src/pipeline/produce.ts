import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { channel, log, profile, setStep, updateVideo, video } from "../core/db";
import { videoDir } from "../core/paths";
import { mediaDuration, speak } from "../providers/voice";
import { MAP_CREDIT, MAP_SCREEN, drawMap, sameName } from "../providers/map";
import { photos } from "../providers/photos";
import { CODEX, codexBusy, codexDraw } from "../providers/codex";
import { cutout } from "../providers/layers";
import { aiImage, stockVideo } from "../providers/visuals";
import { notify } from "../core/notify";
import { run } from "../core/run";
import { approve } from "../publish/schedule";
import { allSpoken } from "./given";
import { PART_WISH, cleanTags, readOne } from "./plan";
import { WORDS_PER_SECOND, asEmphasis, pickTopic, spokenLength, usableStyles, writeScript } from "./script";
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
  let ch = profile(v);
  const dir = videoDir(id);

  if (!v.topic || !v.angle) {
    setStep(id, "fikir");
    if (v.topic) {
      const r = await readOne(ch, v.wish || v.topic);
      updateVideo(id, { wish: v.wish || v.topic, topic: r.topic || v.topic, angle: r.angle || "Konunun en şaşırtıcı yanı", given: r.given, min_seconds: r.min_seconds, max_seconds: r.max_seconds,
        requirements: [...new Set([...v.requirements.filter((x) => !x.startsWith(PART_WISH)), ...r.requirements])] });
    } else {
      const t = await pickTopic(ch, v);
      updateVideo(id, t);
      log("bilgi", `Konu seçildi: ${t.topic}`, id);
    }
    v = video(id)!;
    ch = profile(v);
  }

  if (!v.script || v.revision) {
    setStep(id, "senaryo");
    // Kullanıcının değişiklik isteği süreyi veya hazır metni de değiştirebilir; otomatik düzeltme değiştiremez.
    if (v.revision && v.script && !v.repaired && (v.given.length || /\d|["“”]|seslendirme|ekran yazı/i.test(v.revision))) {
      const r = await readOne(ch, v.revision, JSON.stringify(v.script.scenes.map((s) => ({ seslendirme: s.narration, ekran: s.headline }))));
      updateVideo(id, { given: r.text_change === "yok" ? v.given : r.text_change === "tamami" ? r.given : [], ...(r.min_seconds ? { min_seconds: r.min_seconds, max_seconds: r.max_seconds } : {}) });
      v = video(id)!;
      ch = profile(v);
    }
    // Codex hakkı dolmaya yakınsa senarist baştan başka görsel seçsin; yoksa o sahneler yazıya dönerdi.
    let spared = "";
    if (!v.script && ch.image_service === CODEX && usableStyles(ch).includes("gorsel")) {
      const why = await codexBusy();
      if (why) { ch = { ...ch, styles: ch.styles.filter((s) => s !== "gorsel") }; spared = `Yapay zeka görseli kullanılmadı (${why})`; }
    }
    const { script, notes } = await writeScript(ch, v);
    if (spared) { notes.push(spared); log("uyari", spared, id); }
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
  // Hazır metin kısaltılamaz; istenen süreye sığması için ses anlaşılır kaldığı kadar hızlanır.
  // "Tam 30 saniye" gibi dar istekte aralığın ortası, geniş aralıkta üst sınır hedeflenir.
  const goal = ch.max_seconds < ch.min_seconds * 1.25 ? (ch.min_seconds + ch.max_seconds) / 2 : ch.max_seconds;
  const fixed = allSpoken(v.given), pace = fixed ? Math.min(1.2, Math.max(1, spokenLength(script) / WORDS_PER_SECOND / goal)) : 1;
  const voices = await speak(ch, script.scenes.map((s) => ({
    text: s.narration, base: path.join(dir, `ses-${hash(ch.voice_provider, ch.voice_name, s.narration, ...(pace > 1 ? [pace] : []))}`),
  })), pace);

  setStep(id, "gorseller");
  const scenes: TimedScene[] = script.scenes.map((s, i) => ({ ...s, audio: voices[i].file, duration: voices[i].duration, words: voices[i].words, asset: null, asset_kind: null, asset_seconds: null, credit: null }));
  const fallback = (i: number, why: string) => {
    notes.push(`Üretim: Sahne ${i + 1} görseli alınamadı, yazılı sahne kullanıldı (${why})`);
    scenes[i] = { ...scenes[i], ...asEmphasis(script.scenes[i]) };
  };
  await addDrawings(ch, dir, scenes, notes, fallback);
  await addFootage(ch, dir, scenes, fallback);
  await addPhotos(dir, scenes, fallback);
  await addMaps(ch, dir, scenes, notes, fallback);

  setStep(id, "kurgu");
  const music = pickMusic(id);
  const { final, thumb } = await renderVideo(
    { scenes, hook: script.hook, accent: ch.accent, theme: ch.theme, seed: id, channel: ch.name, music, musicVolume: ch.music_volume }, dir);

  setStep(id, "kontrol");
  const q = await checkVideo(final, ch, script.scenes.map((s, i) => ({ text: s.narration, heard: voices[i].heard })), fixed);
  let review: Review | null = null, fix = "";
  try {
    ({ fix, ...review } = await watchVideo(final, v, scenes, usableStyles(ch).join(", "), notes.filter((n) => n.startsWith("Üretim:")), { fixedText: v.given.length > 0, music: Boolean(music) }));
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
  if (made.errors.length || !made.fields.review || faults(made.fields.review) || made.fields.notes.some((n) => /^(DOĞRULUK|Hazır metin)/.test(n))) {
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

/** Codex'in çizdiği sahneler: arka plan ve varsa önünde ayrı hareket eden nesne. Çizilen dosya bir daha istenmez. */
async function addDrawings(ch: Profile, dir: string, scenes: TimedScene[], notes: string[], fallback: Fallback) {
  const drawn = scenes.flatMap((s, i) => (s.visual === "gorsel" ? [i] : []));
  for (const i of drawn.slice(ch.ai_scenes)) fallback(i, `videoda en çok ${ch.ai_scenes} yapay zeka sahnesi olabilir`);
  if (ch.image_service !== CODEX) return;
  const jobs = drawn.slice(0, ch.ai_scenes).map((i) => {
    const s = scenes[i], front = (s.layer_prompt ?? "").trim();
    return { i, s, front, back: path.join(dir, `gorsel-${hash("codex", s.image_prompt, front)}.jpg`), layer: front ? path.join(dir, `gorsel-${hash("katman", s.image_prompt, front)}.png`) : null };
  });
  const raw = (f: string) => `${f}.ham.png`;
  const wanted = new Map<string, { prompt: string; file: string; transparent?: boolean }>();
  for (const j of jobs) {
    if (!readMeta(j.back)) wanted.set(j.back, { file: raw(j.back), prompt: j.front ? `${j.s.image_prompt}\nThis is an empty background plate. Do not show this subject anywhere, it is added later: ${j.front}` : j.s.image_prompt });
    if (j.layer && !readMeta(j.layer)) wanted.set(j.layer, { file: raw(j.layer), transparent: true, prompt: `${j.front}\nLighting and style must match this setting, but do not draw the setting: ${j.s.image_prompt}` });
  }
  const result = await codexDraw([...wanted.values()]);
  for (const [file, w] of wanted) {
    if (result.get(w.file) !== null) continue;
    let meta: object | null = { kind: "image", credit: null };
    if (w.transparent) meta = { cut: await cutout(w.file, file) };
    else await run("ffmpeg", ["-y", "-v", "error", "-i", w.file, "-frames:v", "1", "-q:v", "2", file]);
    fs.rmSync(w.file, { force: true });
    fs.writeFileSync(`${file}.json`, JSON.stringify(meta));
  }
  for (const { i, s, back, layer } of jobs) {
    if (!readMeta(back)) { fallback(i, result.get(raw(back))?.message ?? "Codex görseli çizemedi"); continue; }
    const cut = layer ? readMeta(layer)?.cut : null;
    if (layer && !cut) notes.push(`Not: Sahne ${i + 1} öndeki nesne olmadan kuruldu (${result.get(raw(layer))?.message ?? "nesne arka planından temiz ayrılmadı"})`);
    Object.assign(s, { asset: back, asset_kind: "image", credit: null, layer: cut ? { file: layer, ...cut } : null });
  }
}

/** Stok video ve Codex dışındaki servislerin yapay zeka görseli. */
async function addFootage(ch: Profile, dir: string, scenes: TimedScene[], fallback: Fallback) {
  const used = new Set<number | string>();
  for (const [i, s] of scenes.entries()) {
    if (s.visual !== "stok" && s.visual !== "gorsel") continue;
    if (s.visual === "gorsel" && ch.image_service === CODEX) continue;
    // Bu servisler tek katman çizer; öndeki nesne aynı görselin içinde istenir.
    const prompt = s.layer_prompt?.trim() ? `${s.image_prompt}\nIn front, as the main subject: ${s.layer_prompt}` : s.image_prompt;
    const file = path.join(dir, `gorsel-${hash(s.visual, s.visual === "stok" ? [i, s.search_query] : [prompt, ch.image_service])}${s.visual === "stok" ? ".mp4" : ".jpg"}`);
    try {
      let a = readMeta(file);
      if (!a) fs.writeFileSync(`${file}.json`, JSON.stringify(a = s.visual === "stok" ? await stockVideo(s.search_query, s.duration + 0.6, file, used) : await aiImage(prompt, file, ch.image_service)));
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
