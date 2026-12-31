import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { VIDEOS } from "@/src/core/paths";
import { video } from "@/src/core/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string; ad: string }> }) {
  const { id, ad } = await params;
  const v = /^\d+$/.test(id) ? video(Number(id)) : null;
  const name = ad === "video" ? v?.file : ad === "kapak" ? v?.thumb : null;
  const file = v && name ? path.join(VIDEOS, String(v.id), path.basename(name)) : null;
  if (!file || !fs.existsSync(file)) return new Response("Bulunamadı", { status: 404 });
  const size = fs.statSync(file).size;
  const headers: Record<string, string> = { "content-type": ad === "video" ? "video/mp4" : "image/jpeg", "accept-ranges": "bytes", "cache-control": "no-cache" };
  if (new URL(req.url).searchParams.has("indir")) headers["content-disposition"] = `attachment; filename="video-${v!.id}.mp4"`;
  const m = req.headers.get("range")?.match(/bytes=(\d+)-(\d*)/);
  const start = m ? Number(m[1]) : 0, end = m?.[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  headers["content-length"] = String(end - start + 1);
  if (m) headers["content-range"] = `bytes ${start}-${end}/${size}`;
  return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream, { status: m ? 206 : 200, headers });
}
