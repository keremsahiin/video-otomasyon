import { bundle } from "@remotion/bundler";
import { ensureBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { MUSIC, ROOT } from "../core/paths";
import { run } from "../core/run";
import type { Theme, TimedScene } from "../core/types";

export type VideoProps = {
  scenes: TimedScene[];
  hook: string;
  accent: string;
  theme: Theme;
  /** Geçişlerin sırası videodan videoya değişsin diye. */
  seed: number;
  channel: string;
  music: string | null;
  musicVolume: number;
};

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

export async function renderVideo(props: VideoProps, outDir: string) {
  await ensureBrowser();
  const files = new Map<string, string>();
  const add = (f: string) => { const k = `${files.size}${path.extname(f)}`; files.set(k, f); return k; };
  const local = {
    ...props,
    scenes: props.scenes.map((s) => ({ ...s, audio: add(s.audio), asset: s.asset ? add(s.asset) : null, layer: s.layer ? { ...s.layer, file: add(s.layer.file) } : null })),
    music: props.music ? add(props.music) : null,
  };
  const srv = await serveFiles(files);
  try {
    const link = (k: string | null) => (k ? `${srv.url}/${k}` : null);
    const inputProps: VideoProps = { ...local, scenes: local.scenes.map((s) => ({ ...s, audio: link(s.audio)!, asset: link(s.asset), layer: s.layer ? { ...s.layer, file: link(s.layer.file)! } : null })), music: link(local.music) };
    const serveUrl = await getBundle();
    const composition = await selectComposition({ serveUrl, id: "Kisa", inputProps });
    const raw = path.join(outDir, "ham.mp4");
    await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: raw, inputProps, crf: 19, pixelFormat: "yuv420p", concurrency: 5, timeoutInMilliseconds: 60_000 });
    const final = path.join(outDir, "video.mp4");
    await run("ffmpeg", ["-y", "-v", "error", "-i", raw, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", `${final}.part.mp4`]);
    fs.renameSync(`${final}.part.mp4`, final);
    fs.rmSync(raw);
    const thumb = path.join(outDir, "kapak.jpg");
    await run("ffmpeg", ["-y", "-v", "error", "-ss", "1.2", "-i", final, "-frames:v", "1", "-q:v", "3", thumb]);
    return { final, thumb };
  } finally {
    srv.close();
  }
}
