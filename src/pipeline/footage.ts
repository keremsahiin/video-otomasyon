import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { MAP_CREDIT, MAP_SCREEN, drawMap, sameName } from "../providers/map";
import { brightness, media, shift, type Crew } from "../providers/photos";
import { CODEX, codexDraw, type Drawing } from "../providers/codex";
import { cutout } from "../providers/layers";
import { aiImage, canDraw } from "../providers/visuals";
import { run } from "../core/run";
import { together } from "../core/trace";
import { FPS, shotCount, splitShots } from "../core/timing";
import { asEmphasis } from "./script";
import { rasterize } from "./render";
import type { Clip, Profile, Scene, TimedScene } from "../core/types";

export const hash = (...p: unknown[]) => crypto.createHash("sha1").update(JSON.stringify(p)).digest("hex").slice(0, 16);

/** `only`: yalnız bu sahneler hazırlanır. `failed`: ses sürerken denenip bulunamayanlar; aynı üretimde bir daha denenmez. */
export interface Round { only?: Set<number>; failed: Map<string, Error> }
/** Sahnelerin bütün görüntülerini hazırlar; çizim, harita ve çekimler birlikte yürür. Ara dosyalar içeriğe göre adlandırılır; hazır olan bir daha aranmaz veya çizilmez. */
export async function addVisuals(ch: Profile, dir: string, scenes: TimedScene[], script: { scenes: Scene[]; flat?: boolean }, notes: string[], crew: Crew | null = null, round: Round = { failed: new Map() }) {
  const fallback: Fallback = (i, why) => {
    notes.push(`Üretim: Sahne ${i + 1} görseli alınamadı, yazılı sahne kullanıldı (${why})`);
    scenes[i] = { ...scenes[i], ...asEmphasis(script.scenes[i]) };
  };
  // Çizilemeyen sahne yazıya, çizilemeyen harita listeye döner ve arkasına çekim ister; çekimler bu yüzden iki turda aranır.
  await together([
    addDrawings(ch, dir, scenes, notes, fallback, round).then(() => addImages(ch, dir, scenes, fallback, round)), addMaps(ch, dir, scenes, notes, fallback, round),
    findClips(ch, dir, scenes, Boolean(script.flat), crew, round),
  ]);
  await addClips(ch, dir, scenes, Boolean(script.flat), notes, fallback, crew, round);
}

const readMeta = (file: string) => { try { return JSON.parse(fs.readFileSync(`${file}.json`, "utf8")); } catch { return null; } };
export type Fallback = (i: number, why: string) => void;

/** Codex'in çizdiği sahneler: arka plan ve varsa önünde ayrı hareket eden nesne. Çizilen dosya bir daha istenmez. */
async function addDrawings(ch: Profile, dir: string, scenes: TimedScene[], notes: string[], fallback: Fallback, { only, failed }: Round) {
  const drawn = scenes.flatMap((s, i) => (s.visual === "gorsel" ? [i] : []));
  for (const i of drawn.slice(ch.ai_scenes)) fallback(i, `videoda en çok ${ch.ai_scenes} yapay zeka sahnesi olabilir`);
  if (ch.image_service !== CODEX) return;
  const jobs = drawn.slice(0, ch.ai_scenes).filter((i) => !only || only.has(i)).map((i) => {
    const s = scenes[i], front = (s.layer_prompt ?? "").trim();
    return { i, s, front, back: path.join(dir, `gorsel-${hash("codex", s.image_prompt, front)}.jpg`), layer: front ? path.join(dir, `gorsel-${hash("katman", s.image_prompt, front)}.png`) : null };
  });
  const raw = (f: string) => `${f}.ham.png`;
  const wanted = new Map<string, Drawing>();
  for (const j of jobs) {
    if (!readMeta(j.back) && !failed.has(j.back)) wanted.set(j.back, { file: raw(j.back), prompt: j.front ? `${j.s.image_prompt}\nThis is an empty background plate. Do not show this subject anywhere, it is added later: ${j.front}` : j.s.image_prompt });
    if (j.layer && !readMeta(j.layer) && !failed.has(j.layer)) wanted.set(j.layer, { file: raw(j.layer), transparent: true, prompt: `${j.front}\nLighting and style must match this setting, but do not draw the setting: ${j.s.image_prompt}` });
  }
  const result = await codexDraw([...wanted.values()], async (w) => {
    const file = w.file.slice(0, -raw("").length);
    let meta: object | null = { kind: "image", credit: null };
    if (w.transparent) meta = { cut: await cutout(w.file, file) };
    else await run("ffmpeg", ["-y", "-v", "error", "-i", w.file, "-frames:v", "1", "-q:v", "2", file]);
    fs.rmSync(w.file, { force: true });
    fs.writeFileSync(`${file}.json`, JSON.stringify(meta));
  });
  for (const [file, e] of result) if (e) failed.set(file.slice(0, -raw("").length), e);
  for (const { i, s, back, layer } of jobs) {
    if (!readMeta(back)) { fallback(i, failed.get(back)?.message ?? "Codex görseli çizemedi"); continue; }
    const cut = layer ? readMeta(layer)?.cut : null;
    if (layer && !cut) notes.push(`Not: Sahne ${i + 1} öndeki nesne olmadan kuruldu (${failed.get(layer)?.message ?? "nesne arka planından temiz ayrılmadı"})`);
    Object.assign(s, { asset: back, asset_kind: "image", credit: null, layer: cut ? { file: layer, ...cut } : null });
  }
}

/** Codex dışındaki servislerin yapay zeka görseli. */
async function addImages(ch: Profile, dir: string, scenes: TimedScene[], fallback: Fallback, { only, failed }: Round) {
  for (const [i, s] of scenes.entries()) {
    if (s.visual !== "gorsel" || ch.image_service === CODEX || (only && !only.has(i))) continue;
    // Bu servisler tek katman çizer; öndeki nesne aynı görselin içinde istenir.
    const prompt = s.layer_prompt?.trim() ? `${s.image_prompt}\nIn front, as the main subject: ${s.layer_prompt}` : s.image_prompt;
    const file = path.join(dir, `gorsel-${hash("gorsel", [prompt, ch.image_service])}.jpg`);
    try {
      if (failed.has(file)) throw failed.get(file);
      if (!readMeta(file)) fs.writeFileSync(`${file}.json`, JSON.stringify(await aiImage(prompt, file, ch.image_service)));
      Object.assign(s, { asset: file, asset_kind: "image" });
    } catch (e) { failed.set(file, e as Error); fallback(i, (e as Error).message); }
  }
}

interface Want { search: string; alt: string; show: string; named: boolean; take: number }
/** Sahnede sırayla görünmesi istenen görüntüler. foto'nun ilki adı belli şeyin kendisidir. */
function wants(s: TimedScene): Want[] {
  const shots = (s.shots ?? []).filter((x) => x.search.trim()).map((x) => ({ search: x.search.trim(), alt: "", show: x.show, named: false, take: x.take ?? 0 }));
  if (s.visual === "foto") return [{ search: s.search_query, alt: s.alt_query ?? "", show: s.search_query, named: true, take: s.take ?? 0 }, ...shots];
  return s.visual === "stok" ? [{ search: s.search_query, alt: shots[0]?.search ?? "", show: s.search_query, named: false, take: s.take ?? 0 }, ...shots] : shots;
}
interface Found { file: string; kind: "video" | "image"; id: string; focus: [number, number]; width: number; height: number; light?: number; seconds: number | null; query: string; credit: string | null; screen?: string }

/** Bulunan görüntüleri sahneye yayar. Klip kendi payından uzun süremez. Görüntü azsa aynısı bir uzak bir yakın planla döner:
 *  hiçbir plan 2-3 saniyeden uzun sürmez. */
export function arrange(frames: number, planned: number, found: Found[]): Clip[] {
  const used = new Map<Found, number>();
  return splitShots(frames, Math.max(planned, found.length)).map((p, k) => {
    const x = found[k % found.length], before = used.get(x) ?? 0, skip = (x.seconds ?? 0) * FPS >= before + p.frames + 11 ? before : 0;
    used.set(x, skip + p.frames);
    const scale = Math.max(1080 / x.width, 1920 / x.height);
    return {
      ...p, skip, file: x.file, kind: x.kind, seconds: x.seconds, credit: x.credit, screen: x.screen ?? null, light: x.light,
      focus: [shift(x.width * scale, 1080, x.focus[0], 0.5), shift(x.height * scale, 1920, x.focus[1], 0.45)],
      close: Math.floor(k / found.length) % 2 === 1, framed: x.kind === "image" && (scale > 1.6 || x.width / x.height > 1.9),
    };
  });
}
/** Konunun ekranda düştüğü yükseklik; yazının durduğu üst bölgeye giriyorsa yazı alta alınır. */
function subjectHigh(x: Found): boolean {
  if (x.kind === "video") return false;
  const scale = Math.max(1080 / x.width, 1920 / x.height), h = x.height * scale;
  return (x.focus[1] / 100) * h - (shift(h, 1920, x.focus[1], 0.45) / 100) * Math.max(0, h - 1920) < 720;
}

const picture = (s: TimedScene) => s.visual === "foto" || s.visual === "stok";
/** Sahnelerin arkasındaki gerçek görüntüler: eksik olanlar tek seferde seçilir ki aynı kare iki sahneye düşmesin. */
async function findClips(ch: Profile, dir: string, scenes: TimedScene[], flat: boolean, crew: Crew | null, { only, failed }: Round) {
  const on = { stock: ch.styles.includes("stok"), archive: ch.styles.includes("foto") }, times = new Map<string, number>();
  const jobs = scenes.flatMap((s, i) => {
    const list = wants(s), behind = !s.asset && !["harita", "gorsel"].includes(s.visual);
    if (!behind || !list.length || (!picture(s) && (flat || (!on.stock && !on.archive)))) return [];
    const n = shotCount(s.frames, s.cut?.pace), parts = splitShots(s.frames, n);
    return parts.map((p, k) => {
      const w = list[k % list.length], key = `${w.named}|${w.search}|${w.alt}${w.take ? `|${w.take}` : ""}`, nth = times.get(key) ?? 0;
      times.set(key, nth + 1);
      return { i, k, n, w, seconds: p.frames / FPS, file: path.join(dir, `gorsel-${hash("cekim", key, nth)}`) };
    });
  }).filter((j) => !only || only.has(j.i));
  const ready = (j: (typeof jobs)[number]): Found | null => {
    const m = readMeta(j.file);
    return m && fs.existsSync(path.join(dir, m.file)) && (m.kind === "image" || m.seconds >= j.seconds + 0.36) ? { ...m, file: path.join(dir, m.file) } : null;
  };
  const missing = jobs.filter((j) => !ready(j) && !failed.has(j.file));
  // Bu videoda daha önce kullanılan kareler, sahnesi değişse de yeniden seçilmez.
  const old = fs.readdirSync(dir).filter((f) => /^gorsel-[0-9a-f]+\.json$/.test(f)).map((f) => readMeta(path.join(dir, f.slice(0, -5)))).filter((m) => m?.id && fs.existsSync(path.join(dir, m.file)));
  const got = missing.length ? await media(missing.map((j) => ({
    file: j.file, query: j.w.search, alt: j.w.alt, show: j.w.show, named: j.w.named, narration: scenes[j.i].narration, headline: scenes[j.i].headline, seconds: j.seconds, most: Math.min(12, scenes[j.i].frames / FPS + 3),
  })), new Set(old.map((m) => String(m.id))), on, crew) : new Map();
  for (const [file, m] of got) if (m instanceof Error) failed.set(file, m); else fs.writeFileSync(`${file}.json`, JSON.stringify({ ...m, file: path.basename(m.file) }));
  return { jobs, ready, old };
}
/** Bulunan görüntüleri sahnelere yerleştirir. Hiç görüntü bulunamayan sahneye, hakkı varsa Codex arka plan çizer. */
async function addClips(ch: Profile, dir: string, scenes: TimedScene[], flat: boolean, notes: string[], fallback: Fallback, crew: Crew | null, round: Round) {
  const { jobs, ready, old } = await findClips(ch, dir, scenes, flat, crew, round), { failed } = round;
  const shown = new Set(jobs.map((j) => ready(j)?.id));
  const bare: number[] = [];
  for (const i of new Set(jobs.map((j) => j.i))) {
    const s = scenes[i], own = jobs.filter((j) => j.i === i), found: Found[] = [];
    for (const j of own) {
      let x = ready(j);
      if (!x && j.w.named) {
        // Düzeltmede arama sözü değişip yenisi bulunamadıysa, aynı şeyin eldeki fotoğrafı yazılı sahneden iyidir.
        const spare = old.find((m) => !shown.has(m.id) && m.kind === "image" && m.query && (sameName(j.w.search, m.query) || sameName(m.query, j.w.search)));
        if (spare) { shown.add(spare.id); x = { ...spare, file: path.join(dir, spare.file) }; }
      }
      if (x) found.push(x);
      // Adı söylenen yerin yerine başka bir yer gösterilmez: sahne yazıya döner, arkasında genel görüntü kalır.
      else if (j.w.named && j.k === 0) fallback(i, failed.get(j.file)?.message ?? "fotoğraf bulunamadı");
    }
    if (found.length) Object.assign(scenes[i], { clips: arrange(s.frames, own[0].n, found), title_low: picture(scenes[i]) && subjectHigh(found[0]) && !arrange(s.frames, 1, [found[0]])[0].framed });
    else bare.push(i);
  }
  const budget = ch.styles.includes("gorsel") && canDraw(ch) ? Math.max(0, ch.ai_scenes - scenes.filter((s) => s.visual === "gorsel").length) : 0;
  const draw = bare.slice(0, budget).map((i) => {
    const w = wants(scenes[i]).find((x) => !x.named), show = w?.show || w?.search || scenes[i].narration;
    return { i, file: path.join(dir, `gorsel-${hash("arka", show, ch.image_service)}.jpg`), prompt: `${show}\nRealistic cinematic photograph used as a calm background behind text.` };
  });
  const todo = draw.filter((d) => !readMeta(d.file) && !failed.has(d.file));
  const size = async (file: string) => JSON.parse((await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", file])).stdout).streams[0];
  const keep = async (file: string) => fs.writeFileSync(`${file}.json`, JSON.stringify({ kind: "image", ...(await size(file)), light: await brightness(file) }));
  if (ch.image_service === CODEX && todo.length) {
    const out = await codexDraw(todo.map((d) => ({ file: `${d.file}.ham.png`, prompt: d.prompt })), async (w) => {
      const file = w.file.slice(0, -".ham.png".length);
      await run("ffmpeg", ["-y", "-v", "error", "-i", w.file, "-frames:v", "1", "-q:v", "2", file]);
      fs.rmSync(w.file, { force: true });
      await keep(file);
    });
    for (const d of todo) { const e = out.get(`${d.file}.ham.png`); if (e) failed.set(d.file, e); }
  } else for (const d of todo) try { await aiImage(d.prompt, d.file, ch.image_service); await keep(d.file); } catch (e) { failed.set(d.file, e as Error); }
  for (const i of bare) {
    const d = draw.find((x) => x.i === i), m = d && readMeta(d.file);
    if (picture(scenes[i]) && !m) fallback(i, "uygun görüntü bulunamadı");
    if (m) Object.assign(scenes[i], { drawn: true, clips: arrange(scenes[i].frames, shotCount(scenes[i].frames, scenes[i].cut?.pace), [{ file: d.file, kind: "image", id: d.file, focus: [50, 50], width: m.width, height: m.height, light: m.light, seconds: null, query: "", credit: null }]) });
    else notes.push(`Üretim: Sahne ${i + 1} arkasına uygun gerçek görüntü bulunamadı, düz zemin kullanıldı${d && failed.get(d.file) ? ` (${failed.get(d.file)!.message})` : ""}`);
  }
}

async function addMaps(ch: Profile, dir: string, scenes: TimedScene[], notes: string[], fallback: Fallback, { only }: Round) {
  for (const [i, s] of scenes.entries()) {
    if (s.visual !== "harita" || (only && !only.has(i))) continue;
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
      Object.assign(s, { visual: "liste", items: names.slice(0, 4).map((label) => ({ label, value: null, display: "" })), shots: names.slice(0, 3).map((n) => ({ search: n, show: `A view of ${n}` })) });
    }
  }
}
