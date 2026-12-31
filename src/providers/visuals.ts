import fs from "node:fs";
import { download } from "../core/net";
import { secret } from "../core/secrets";
import { service, setting } from "../core/db";
import { run } from "../core/run";
import { CODEX, codexSignedIn } from "./codex";
import { serviceImage } from "./custom";
import type { Channel } from "../core/types";

/** Kanalın seçtiği çizer bağlı mı? */
export const canDraw = (ch: Pick<Channel, "image_service">) => Boolean(ch.image_service === CODEX ? codexSignedIn() : ch.image_service ? service(ch.image_service) : secret("OPENAI_API_KEY"));

/** `credit` açıklamaya, `screen` videonun üstüne yazılır. */
export interface Asset { kind: "video" | "image"; credit: string | null; screen?: string; id?: number | string }

interface PexelsVideo { id: number; duration: number; user: { name: string }; video_files: { link: string; width: number; height: number; file_type: string }[] }

/** Pexels'ten dikey stok video. `used` aynı videoda aynı klibin tekrar çıkmasını önler. */
export async function stockVideo(q: string, seconds: number, file: string, used: Set<number | string>): Promise<Asset> {
  const key = secret("PEXELS_API_KEY");
  if (!key) throw new Error("Pexels API anahtarı girilmemiş");
  const res = await fetch(`https://api.pexels.com/videos/search?${new URLSearchParams({ query: q, orientation: "portrait", per_page: "15" })}`, {
    headers: { Authorization: key }, signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Pexels ${res.status}`);
  const all = ((await res.json()) as { videos: PexelsVideo[] }).videos.filter((v) => !used.has(v.id));
  const pick = all.find((v) => v.duration >= seconds) ?? all[0];
  if (!pick) throw new Error(`Pexels'te sonuç yok: ${q}`);
  const files = pick.video_files.filter((f) => f.file_type === "video/mp4" && f.height > f.width).sort((a, b) => a.width - b.width);
  const best = files.find((f) => f.width >= 1080) ?? files.at(-1);
  if (!best) throw new Error(`Pexels'te dikey dosya yok: ${q}`);
  await download(best.link, file);
  return { kind: "video", credit: `${pick.user.name} / Pexels`, id: pick.id };
}

/** `serviceId` 0 ise OpenAI, değilse panelden eklenen servis kullanılır. Codex görselleri `codexDraw` ile toplu çizilir. */
export async function aiImage(prompt: string, file: string, serviceId = 0): Promise<Asset> {
  if (serviceId) {
    const s = service(serviceId);
    if (!s) throw new Error("Seçili görsel servisi silinmiş");
    // Servisler png, webp veya jpeg döndürebilir; kurguya hep jpeg girer.
    fs.writeFileSync(`${file}.ham`, await serviceImage(s, prompt));
    await run("ffmpeg", ["-y", "-v", "error", "-i", `${file}.ham`, "-frames:v", "1", "-q:v", "2", file]);
    fs.rmSync(`${file}.ham`);
    return { kind: "image", credit: null };
  }
  const key = secret("OPENAI_API_KEY");
  if (!key) throw new Error("OpenAI API anahtarı girilmemiş");
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ model: setting("openai_image_model") || "gpt-image-2.6-flare", prompt, size: "1024x1536", quality: "medium", output_format: "jpeg" }),
    signal: AbortSignal.timeout(240_000),
  });
  if (!res.ok) throw new Error(`OpenAI görsel ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const b64 = ((await res.json()) as { data: { b64_json: string }[] }).data[0]?.b64_json;
  if (!b64) throw new Error("OpenAI görsel döndürmedi");
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
  return { kind: "image", credit: null };
}
