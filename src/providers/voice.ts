import fs from "node:fs";
import path from "node:path";
import { run } from "../core/run";
import { MODELS, ROOT } from "../core/paths";
import { secret } from "../core/secrets";
import { normalize, spokenToken } from "../core/turkish";
import type { Channel, Word } from "../core/types";

export interface Spoken { file: string; words: Word[]; heard: string; duration: number }
type Timed = [string, number, number];

export async function mediaDuration(file: string) {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]);
  return Number(stdout.trim());
}

/** Duyulan kelimelerin zamanlarını senaryodaki yazıma aktarır. Eşleşmeyen kelimeler
 *  (ör. "1923" ↔ "bin dokuz yüz...") iki eşleşme arasına harf sayısına göre dağıtılır. */
export function alignWords(text: string, heard: Timed[], duration: number): Word[] {
  const tokens = text.split(/\s+/).filter(Boolean);
  const a = tokens.map((t) => normalize(spokenToken(t)));
  const b = heard.map((h) => normalize(h[0]));
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i][j] = a[i] && a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const times: ([number, number] | null)[] = tokens.map(() => null);
  for (let i = 0, j = 0; i < a.length && j < b.length; )
    if (a[i] && a[i] === b[j]) { times[i++] = [heard[j][1], heard[j][2]]; j++; }
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) i++;
    else j++;
  const speechStart = heard[0]?.[1] ?? 0;
  const speechEnd = heard.at(-1)?.[2] ?? duration;
  for (let i = 0; i < times.length; ) {
    if (times[i]) { i++; continue; }
    let k = i;
    while (k < times.length && !times[k]) k++;
    const from = i ? times[i - 1]![1] : Math.min(speechStart, times[k]?.[0] ?? speechStart);
    const to = Math.max(from, times[k]?.[0] ?? speechEnd);
    const weight = a.slice(i, k).map((w) => Math.max(1, w.length));
    const total = weight.reduce((x, y) => x + y, 0);
    let t = from;
    for (let n = i; n < k; n++) { const end = t + ((to - from) * weight[n - i]) / total; times[n] = [t, end]; t = end; }
    i = k;
  }
  return tokens.map((text, i) => ({ text, start: times[i]![0], end: times[i]![1] }));
}

async function localVoice(items: { text: string; file: string }[], voice: string, pace: number): Promise<Timed[][] & { heard?: string[] }> {
  const { stdout } = await run(path.join(ROOT, ".venv/bin/python"), [path.join(ROOT, "python/ses.py")], {
    input: JSON.stringify({
      voice, speed: 1.05 * pace,
      jobs: items.map((i) => ({ text: i.text.split(/\s+/).map(spokenToken).join(" "), wav: i.file, synth: !fs.existsSync(i.file) })),
    }),
    env: { OTOMASYON_MODELLER: MODELS, SUPERTONIC_CACHE_DIR: path.join(MODELS, "supertonic"), HF_HOME: path.join(MODELS, "hf") },
    timeoutMs: 15 * 60_000,
  });
  const res = JSON.parse(stdout.trim().split("\n").at(-1)!) as { heard: string; words: Timed[] }[];
  return Object.assign(res.map((r) => r.words), { heard: res.map((r) => r.heard) });
}

/** ElevenLabs bağlantısı. Kanal ayarından seçilip anahtar girilene kadar kullanılmaz. */
async function elevenLabs(text: string, file: string, voiceId: string): Promise<Timed[]> {
  const key = secret("ELEVENLABS_API_KEY");
  if (!key) throw new Error("ElevenLabs seçili ama API anahtarı girilmemiş");
  const say = text.split(/\s+/).filter(Boolean).map(spokenToken).join(" ");
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ text: say, model_id: "eleven_v3", language_code: "tr" }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = (await res.json()) as {
    audio_base64: string;
    alignment: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };
  };
  fs.writeFileSync(file, Buffer.from(j.audio_base64, "base64"));
  const words: Timed[] = [];
  let cur: Timed | null = null;
  j.alignment.characters.forEach((c, i) => {
    if (/\s/.test(c)) { cur = null; return; }
    if (!cur) words.push((cur = ["", j.alignment.character_start_times_seconds[i], 0]));
    cur[0] += c;
    cur[2] = j.alignment.character_end_times_seconds[i];
  });
  return words;
}

export async function speak(ch: Channel, scenes: { text: string; base: string }[], pace = 1): Promise<Spoken[]> {
  if (ch.voice_provider === "elevenlabs") {
    const voiceId = secret("ELEVENLABS_VOICE_ID");
    if (!voiceId) throw new Error("ElevenLabs seçili ama ses kimliği (Voice ID) girilmemiş");
    const out: Spoken[] = [];
    for (const s of scenes) {
      const file = `${s.base}.mp3`, meta = `${s.base}.json`;
      // Zamanlama dosyası en son yazılır; varsa ses de tamdır ve ücretli çağrı tekrarlanmaz.
      if (!fs.existsSync(meta)) fs.writeFileSync(meta, JSON.stringify(await elevenLabs(s.text, file, voiceId)));
      const words = JSON.parse(fs.readFileSync(meta, "utf8")) as Timed[];
      const duration = await mediaDuration(file);
      out.push({ file, duration, heard: s.text, words: alignWords(s.text, words, duration) });
    }
    return out;
  }
  const items = scenes.map((s) => ({ text: s.text, file: `${s.base}.wav` }));
  const timed = await localVoice(items, ch.voice_name, pace);
  return Promise.all(items.map(async (it, i) => {
    const duration = await mediaDuration(it.file);
    return { file: it.file, duration, heard: timed.heard![i], words: alignWords(it.text, timed[i], duration) };
  }));
}
