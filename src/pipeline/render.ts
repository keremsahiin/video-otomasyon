import { bundle } from "@remotion/bundler";
import { ensureBrowser, makeCancelSignal, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { MUSIC, ROOT } from "../core/paths";
import { run } from "../core/run";
import type { Work } from "../core/trace";
import { FPS } from "../core/timing";
import type { Palette, Theme, TimedScene } from "../core/types";

export type VideoProps = {
  scenes: TimedScene[];
  hook: string;
  accent: string;
  theme: Theme;
  /** Geçişlerin sırası videodan videoya değişsin diye. */
  seed: number;
  channel: string;
  palette: Palette | null;
  /** Son sahnede görünen veri kaynağı. */
  source: string;
};
/** Konuşmanın altına karıştırılan sesler. `gain` müziğin düzeyi. */
export interface Sound { music: string | null; gain: number; effects: string | null }

let bundled: Promise<string> | null = null;
const getBundle = () => (bundled ??= bundle({ entryPoint: path.join(ROOT, "remotion/index.ts") }).catch((e) => { bundled = null; throw e; }));

/** Kurgu tarayıcısının dosyalara ulaşması için yalnızca bu bilgisayara açık geçici sunucu. */
async function serveFiles(files: Map<string, string>) {
  const server = http.createServer((req, res) => {
    const file = files.get(decodeURIComponent((req.url ?? "").slice(1)));
    if (!file) { res.writeHead(404).end(); return; }
    const size = fs.statSync(file).size;
    const type = { ".mp4": "video/mp4", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".m4a": "audio/mp4" }[path.extname(file)] ?? "application/octet-stream";
    const head = { "content-type": type, "access-control-allow-origin": "*", "accept-ranges": "bytes" };
    const m = req.headers.range?.match(/bytes=(\d+)-(\d*)/);
    if (m) {
      const start = Number(m[1]), end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
      if (start >= size) { res.writeHead(416, { "content-range": `bytes */${size}` }).end(); return; }
      res.writeHead(206, { ...head, "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
      fs.createReadStream(file, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { ...head, "content-length": size });
      fs.createReadStream(file).pipe(res);
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

export function pickMusic(seed: number): string | null {
  const all = fs.readdirSync(MUSIC).filter((f) => /\.(mp3|m4a|wav)$/i.test(f)).sort();
  return all.length ? path.join(MUSIC, all[seed % all.length]) : null;
}

/** Harita çizimini bir kez resme çevirir; yüz binlerce çizgi her karede yeniden çizilmesin. */
export async function rasterize(svg: string, out: string) {
  await ensureBrowser();
  const src = `${out}.svg`;
  fs.writeFileSync(src, svg);
  const srv = await serveFiles(new Map([["zemin.svg", src]]));
  try {
    const inputProps = { src: `${srv.url}/zemin.svg` }, serveUrl = await getBundle();
    const composition = await selectComposition({ serveUrl, id: "Zemin", inputProps });
    await renderStill({ composition, serveUrl, output: out, inputProps, imageFormat: "jpeg", jpegQuality: 92, scale: 1.5, timeoutInMilliseconds: 60_000 });
  } finally { srv.close(); fs.rmSync(src, { force: true }); }
}

/** Müzik konuşma sürerken kendiliğinden kısılır, susunca yükselir. */
function mix(raw: string, { music, gain, effects }: Sound, seconds: number): string[] {
  const inputs = ["-i", raw], chain = ["[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[ses][anahtar]"], mixed = ["[ses]"];
  if (music) {
    inputs.push("-stream_loop", "-1", "-i", music);
    chain.push(`[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${seconds},volume=${gain.toFixed(3)},afade=t=out:st=${Math.max(0, seconds - 1.2).toFixed(2)}:d=1.2[m0]`, "[m0][anahtar]sidechaincompress=threshold=0.03:ratio=5:attack=20:release=350[muzik]");
    mixed.push("[muzik]");
  } else chain.push("[anahtar]anullsink");
  if (effects) { inputs.push("-i", effects); chain.push(`[${music ? 2 : 1}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.5[efekt]`); mixed.push("[efekt]"); }
  return [...inputs, "-filter_complex", `${chain.join(";")};${mixed.join("")}amix=inputs=${mixed.length}:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[son]`, "-map", "0:v", "-map", "[son]", "-t", seconds.toFixed(3)];
}

export async function renderVideo(props: VideoProps, sound: Sound, outDir: string, w?: Work) {
  await ensureBrowser();
  const files = new Map<string, string>();
  const add = (f: string) => { const k = `${files.size}${path.extname(f)}`; files.set(k, f); return k; };
  const local = {
    ...props,
    scenes: props.scenes.map((s) => ({ ...s, audio: add(s.audio), asset: s.asset ? add(s.asset) : null, layer: s.layer ? { ...s.layer, file: add(s.layer.file) } : null, clips: s.clips?.map((c) => ({ ...c, file: add(c.file) })) })),
  };
  const srv = await serveFiles(files);
  try {
    const link = (k: string | null) => (k ? `${srv.url}/${k}` : null);
    const inputProps: VideoProps = { ...local, scenes: local.scenes.map((s) => ({ ...s, audio: link(s.audio)!, asset: link(s.asset), layer: s.layer ? { ...s.layer, file: link(s.layer.file)! } : null, clips: s.clips?.map((c) => ({ ...c, file: link(c.file)! })) })) };
    const serveUrl = await getBundle();
    const composition = await selectComposition({ serveUrl, id: "Kisa", inputProps });
    const raw = path.join(outDir, "ham.mp4");
    const { cancelSignal, cancel } = makeCancelSignal();
    if (w?.signal?.aborted) cancel(); else w?.signal?.addEventListener("abort", cancel, { once: true });
    await renderMedia({ cancelSignal, onProgress: ({ progress }) => w?.act(`Kareleri çiziyor: %${Math.floor(progress * 20) * 5}`), composition, serveUrl, codec: "h264", outputLocation: raw, inputProps, crf: 19, pixelFormat: "yuv420p", concurrency: 5, timeoutInMilliseconds: 60_000 });
    w?.act("Sesi, müziği ve efektleri karıştırıyor");
    const final = path.join(outDir, "video.mp4");
    await run("ffmpeg", ["-y", "-v", "error", ...mix(raw, sound, composition.durationInFrames / FPS), "-c:v", "copy", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", `${final}.part.mp4`]);
    fs.renameSync(`${final}.part.mp4`, final);
    fs.rmSync(raw);
    const thumb = path.join(outDir, "kapak.jpg");
    await run("ffmpeg", ["-y", "-v", "error", "-ss", "1.2", "-i", final, "-frames:v", "1", "-q:v", "3", thumb]);
    return { final, thumb };
  } finally {
    srv.close();
  }
}
