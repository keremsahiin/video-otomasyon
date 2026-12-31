import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { channel, log, setStep, updateVideo, video } from "../core/db";
import { videoDir } from "../core/paths";
import { mediaDuration, speak } from "../providers/voice";
import { aiImage, stockVideo } from "../providers/visuals";
import { notify } from "../core/notify";
import { approve } from "../publish/schedule";
import { asEmphasis, pickTopic, writeScript } from "./script";
import { pickMusic, renderVideo } from "./render";
import { checkVideo } from "./quality";
import type { TimedScene } from "../core/types";

const hash = (...p: unknown[]) => crypto.createHash("sha1").update(JSON.stringify(p)).digest("hex").slice(0, 16);

/** Bir videoyu baştan sona üretir. Ara dosyalar içeriğe göre adlandırılır: yarıda kalan üretim
 *  kaldığı yerden sürer, "şunu değiştir" isteğinde yalnız değişen sahneler yeniden üretilir. */
export async function produce(id: number): Promise<void> {
  let v = video(id);
  if (!v) return;
  const ch = channel(v.channel_id);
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
      hashtags: script.hashtags.map((h) => h.replace(/[#\s]/g, "")).filter(Boolean), x_text: script.x_text,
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
  const used = new Set<number>();
  const scenes: TimedScene[] = [];
  for (const [i, s] of script.scenes.entries()) {
    const voice = voices[i];
    const timed: TimedScene = { ...s, audio: voice.file, duration: voice.duration, words: voice.words, asset: null, asset_kind: null, asset_seconds: null, credit: null };
    if (s.visual === "stok" || s.visual === "gorsel") {
      const file = path.join(dir, `gorsel-${hash(s.visual, s.visual === "stok" ? [i, s.search_query] : [s.image_prompt, ch.image_service])}${s.visual === "stok" ? ".mp4" : ".jpg"}`);
      const meta = `${file}.json`;
      try {
        if (!fs.existsSync(meta))
          fs.writeFileSync(meta, JSON.stringify(s.visual === "stok" ? await stockVideo(s.search_query, voice.duration + 0.6, file, used) : await aiImage(s.image_prompt, file, ch.image_service)));
        const a = JSON.parse(fs.readFileSync(meta, "utf8"));
        // Önceki üretimden kalan klip de sayılır; değişen sahne aynı klibi yeniden seçmesin.
        if (a.id) used.add(a.id);
        Object.assign(timed, { asset: file, asset_kind: a.kind, asset_seconds: a.kind === "video" ? await mediaDuration(file) : null, credit: a.credit });
      } catch (e) {
        notes.push(`Üretim: Sahne ${i + 1} görseli alınamadı, yazılı sahne kullanıldı (${(e as Error).message})`);
        Object.assign(timed, asEmphasis(s));
      }
    }
    scenes.push(timed);
  }

  setStep(id, "kurgu");
  const { final, thumb } = await renderVideo(
    { scenes, hook: script.hook, accent: ch.accent, channel: ch.name, music: pickMusic(id), musicVolume: ch.music_volume }, dir);

  setStep(id, "kontrol");
  const q = await checkVideo(final, ch, script.scenes.map((s, i) => ({ text: s.narration, heard: voices[i].heard })));
  notes.push(...q.warnings.map((w) => `Üretim: ${w}`), ...q.errors.map((w) => `Üretim: SORUN: ${w}`));
  const credits = [...new Set(scenes.map((s) => s.credit).filter(Boolean))];
  fs.writeFileSync(path.join(dir, "kunye.json"), JSON.stringify({ credits, aiImages: scenes.some((s) => s.asset_kind === "image") }));
  updateVideo(id, { status: "onay_bekliyor", step: null, notes, file: path.basename(final), thumb: path.basename(thumb), duration: q.duration, error: null });
  log("bilgi", `Video hazır (${q.duration.toFixed(0)} sn)`, id);

  if (!channel(ch.id).auto_publish) { await notify("Video onayını bekliyor", script.title); return; }
  // Otomatik paylaşım açıkken bile sorunlu video insan onayına kalır.
  if (q.errors.length || notes.some((n) => n.startsWith("DOĞRULUK"))) {
    log("uyari", "Kalite kontrolde sorun bulundu, otomatik paylaşılmadı; onayınızı bekliyor", id);
    await notify("Video kontrolden geçemedi, onayını bekliyor", script.title);
  } else if (!channel(ch.id).platforms.length) {
    log("uyari", "Kanalda paylaşılacak yer seçili değil, video onayınızı bekliyor", id);
    await notify("Video onayını bekliyor", script.title);
  } else approve(id);
}

