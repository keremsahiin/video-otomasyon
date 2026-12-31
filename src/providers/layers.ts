import fs from "node:fs";
import { run } from "../core/run";
import type { Layer } from "../core/types";

const W = 64, H = 96;

/** Küçük saydamlık haritasından nesnenin yerini bulur. Zemini kesilmemiş veya kenardan taşan nesne katman olamaz. */
export function readAlpha(a: Uint8Array, w = W, h = H): { x: number; y: number; w: number; h: number; bottom: boolean } | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1, solid = 0;
  const edge = { top: 0, bottom: 0, left: 0, right: 0 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (a[y * w + x] < 40) continue;
    solid++;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    if (y === 0) edge.top++;
    if (y === h - 1) edge.bottom++;
    if (x === 0) edge.left++;
    if (x === w - 1) edge.right++;
  }
  const share = solid / (w * h);
  if (share < 0.02 || share > 0.85) return null;
  if (edge.top > w * 0.08 || edge.left > h * 0.08 || edge.right > h * 0.08) return null;
  return { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h, bottom: edge.bottom > w * 0.08 };
}

/** Saydam görseli nesnenin sınırlarına kırpar. Nesne temiz kesilmemişse null döner; sahne yalnız arka planla kurulur. */
export async function cutout(raw: string, file: string): Promise<Omit<Layer, "file"> | null> {
  const map = `${raw}.alfa`;
  try {
    await run("ffmpeg", ["-y", "-v", "error", "-i", raw, "-vf", `format=rgba,alphaextract,scale=${W}:${H}:flags=area`, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", map]);
    const box = readAlpha(fs.readFileSync(map));
    if (!box) return null;
    const { stdout } = await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", raw]);
    const [iw, ih] = stdout.trim().split("x").map(Number);
    // Harita kaba olduğu için bir göz pay bırakılır; damla gibi küçük parçalar kesilmesin.
    const x = Math.max(0, Math.floor((box.x - 1 / W) * iw)), y = Math.max(0, Math.floor((box.y - 1 / H) * ih));
    const w = Math.min(iw - x, Math.ceil((box.w + 2 / W) * iw)), h = Math.min(ih - y, Math.ceil((box.h + 2 / H) * ih));
    await run("ffmpeg", ["-y", "-v", "error", "-i", raw, "-vf", `format=rgba,crop=${w}:${h}:${x}:${y}`, "-frames:v", "1", file]);
    return { w, h, bottom: box.bottom };
  } finally { fs.rmSync(map, { force: true }); }
}
