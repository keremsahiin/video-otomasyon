import { run } from "../core/run";
import { similarity } from "../core/turkish";
import type { Channel } from "../core/types";

export interface Quality { duration: number; size: string; fps: number; errors: string[]; warnings: string[] }

export async function checkVideo(file: string, ch: Channel, speech: { text: string; heard: string }[], fixedText = false, target: number | null = null): Promise<Quality> {
  const errors: string[] = [], warnings: string[] = [];
  const probe = JSON.parse((await run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file])).stdout);
  const v = probe.streams.find((s: any) => s.codec_type === "video"), a = probe.streams.find((s: any) => s.codec_type === "audio");
  const duration = Number(probe.format.duration);
  if (!v || v.width !== 1080 || v.height !== 1920) errors.push(`Görüntü boyutu beklenenden farklı: ${v?.width}x${v?.height}`);
  const [up, down] = String(v?.avg_frame_rate ?? "0/1").split("/").map(Number), fps = Math.round((up / (down || 1)) * 100) / 100;
  if (v && Math.abs(fps - 30) > 0.1) errors.push(`Saniyede ${fps} kare var, 30 olmalı`);
  if (!a) errors.push("Videoda ses yok");
  if (target) {
const why = duration > target ? "Verdiğiniz metin en hızlı anlaşılır okumada bile sığmıyor ve değiştirilmedi; süre için metni kısaltın" : "Verdiğiniz metin değiştirilmedi; süre için metni uzatın";
    if (Math.abs(duration - target) > 0.2) (fixedText ? warnings : errors).push(`Süre ${duration.toFixed(1).replace(".", ",")} sn; istenen tam ${target} sn${fixedText ? `. ${why}` : ""}`);
  } else if (fixedText) {
    if (Math.round(duration) < ch.min_seconds || Math.round(duration) > ch.max_seconds) warnings.push(`Verdiğiniz metin okununca ${duration.toFixed(0)} sn tuttu, istenen ${ch.min_seconds}-${ch.max_seconds} sn. Metin değiştirilmedi; süre için metni ${duration > ch.max_seconds ? "kısaltın" : "uzatın"}`);
  } else if (duration < ch.min_seconds * 0.75 || duration > ch.max_seconds * 1.2) errors.push(`Süre ${duration.toFixed(0)} sn; istenen ${ch.min_seconds}-${ch.max_seconds} sn`);
  else if (duration < ch.min_seconds * 0.92 || duration > ch.max_seconds * 1.08) warnings.push(`Süre ${duration.toFixed(0)} sn, istenen aralığın (${ch.min_seconds}-${ch.max_seconds} sn) biraz dışında`);

  const scan = (await run("ffmpeg", ["-hide_banner", "-i", file, "-vf", "scale=270:-2,blackdetect=d=0.7:pix_th=0.05", "-af", "silencedetect=noise=-45dB:d=2", "-f", "null", "-"])).stderr;
  if (/black_start/.test(scan)) errors.push("Videoda siyah ekran var");
  if (/silence_start/.test(scan)) warnings.push("2 saniyeden uzun sessizlik var");

  speech.forEach((s, i) => {
    const score = similarity(s.text, s.heard);
    if (score < 0.6) errors.push(`Sahne ${i + 1} sesi metinle uyuşmuyor (%${Math.round(score * 100)}). Duyulan: "${s.heard}"`);
    else if (score < 0.85) warnings.push(`Sahne ${i + 1} telaffuzunu dinleyin (%${Math.round(score * 100)}). Duyulan: "${s.heard}"`);
  });
  return { duration, size: `${v?.width}x${v?.height}`, fps, errors, warnings };
}
