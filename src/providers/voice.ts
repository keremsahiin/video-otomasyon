import fs from "node:fs";
import path from "node:path";
import { run } from "../core/run";
import { MODELS, ROOT } from "../core/paths";
import { secret } from "../core/secrets";
import { normalize, similarity, spokenToken } from "../core/turkish";
import type { Channel, Say, Word } from "../core/types";

export interface Spoken { file: string; words: Word[]; heard: string; duration: number; /** Yalnız yerel seste ölçülür. */ pitch?: number; range?: number }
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

/** Yerel seslerin ölçülen ortanca perdesi (Hz) ve canlılığı (perde oynaklığı, yarım ses). Seslendirme yönetmeni buna göre seçer. */
export const VOICES: Record<string, { hz: number; range: number; about: string }> = {
  M1: { hz: 141, range: 4.3, about: "erkek, en ince ve en canlı" }, M2: { hz: 93, range: 3.9, about: "erkek, tok ve canlı" }, M3: { hz: 103, range: 3.4, about: "erkek, orta tok, hızlı okur" },
  M4: { hz: 120, range: 2.9, about: "erkek, orta, sakin" }, M5: { hz: 92, range: 2.1, about: "erkek, tok ve en düz okuyan" },
  F1: { hz: 188, range: 2.7, about: "kadın, ince, sakin" }, F2: { hz: 196, range: 3.2, about: "kadın, en ince, canlı" }, F3: { hz: 166, range: 3.6, about: "kadın, tok ve canlı" },
  F4: { hz: 189, range: 2.5, about: "kadın, ince, hızlı okur" }, F5: { hz: 162, range: 2.5, about: "kadın, en tok, sakin" },
};
/** Yönetmenin kararı olan cümle bu kadar kez okunur, en iyisi seçilir. */
export const READS = 3;
export interface Reading { wav: string; heard: string; words: Timed[]; pitch: number; range: number }
/** Yanlış duyulanlar elenir. Kalanlardan tonu canlı ve sesin olağan perdesine yakın olan seçilir ki sahneden sahneye ses değişmiş gibi olmasın. */
export function bestReading(text: string, reads: Reading[], hz: number): Reading {
  const clear = reads.map((r) => ({ r, same: similarity(text, r.heard) })), most = Math.max(...clear.map((x) => x.same));
  const value = (r: Reading) => (r.pitch ? Math.min(r.range, 5) - 0.6 * Math.abs(12 * Math.log2(r.pitch / hz)) : -9);
  return clear.filter((x) => x.same >= most - 0.04).sort((a, b) => value(b.r) - value(a.r))[0].r;
}

interface Line { /** Sahnenin metni; ekranda görünen yazım */ text: string; file: string; say?: Say }
/** Modele giden okunuş: sayılar yazıyla, yönetmenin verdiği okunuşlarla. */
export function aloud(l: Pick<Line, "text" | "say">): string {
  return (l.say?.text || l.text).split(/\s+/).filter(Boolean).map((t) => {
    const r = l.say?.respell.find((x) => normalize(x.word) && normalize(t.replace(/['’].*$/u, "")) === normalize(x.word));
    return spokenToken(r ? t.replace(/^(\P{L}*)[\p{L}\p{N}.-]*[\p{L}\p{N}]/u, (_, lead) => lead + r.as) : t);
  }).join(" ");
}

async function localVoice(items: Line[], voice: string, pace: number): Promise<Reading[]> {
  const meta = (l: Line) => `${l.file}.json`;
  // Zamanlama dosyası en son yazılır; varsa cümle yeniden okunmaz ve dinlenmez.
  const todo = items.filter((l, i) => !fs.existsSync(meta(l)) && items.findIndex((x) => x.file === l.file) === i);
  if (todo.length) {
    const reads = (l: Line) => (l.say && !fs.existsSync(l.file) ? Array.from({ length: READS }, (_, k) => l.file.replace(/\.wav$/, `.${k}.wav`)) : [l.file]);
    const { stdout } = await run(path.join(ROOT, ".venv/bin/python"), [path.join(ROOT, "python/ses.py")], {
      input: JSON.stringify({ voice, jobs: todo.map((l) => ({ text: aloud(l), wavs: reads(l), synth: !fs.existsSync(l.file), speed: Math.round(1.05 * pace * (l.say?.speed ?? 1) * 1000) / 1000 })) }),
      env: { OTOMASYON_MODELLER: MODELS, SUPERTONIC_CACHE_DIR: path.join(MODELS, "supertonic"), HF_HOME: path.join(MODELS, "hf") },
      timeoutMs: 15 * 60_000,
    });
    const res = JSON.parse(stdout.trim().split("\n").at(-1)!) as Reading[][];
    todo.forEach((l, i) => {
      const r = bestReading(l.text, res[i], VOICES[voice]?.hz ?? 120);
      if (r.wav !== l.file) { fs.renameSync(r.wav, l.file); for (const x of res[i]) if (x !== r) fs.rmSync(x.wav, { force: true }); }
      fs.writeFileSync(meta(l), JSON.stringify({ ...r, wav: path.basename(l.file) }));
    });
  }
  return items.map((l) => JSON.parse(fs.readFileSync(meta(l), "utf8")) as Reading);
}

/** ElevenLabs bağlantısı. Kanal ayarından seçilip anahtar girilene kadar kullanılmaz. */
async function elevenLabs(say: string, file: string, voiceId: string): Promise<Timed[]> {
  const key = secret("ELEVENLABS_API_KEY");
  if (!key) throw new Error("ElevenLabs seçili ama API anahtarı girilmemiş");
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

export async function speak(ch: Channel, scenes: { text: string; base: string; say?: Say }[], pace = 1, voice = ch.voice_name): Promise<Spoken[]> {
  if (ch.voice_provider === "elevenlabs") {
    const voiceId = secret("ELEVENLABS_VOICE_ID");
    if (!voiceId) throw new Error("ElevenLabs seçili ama ses kimliği (Voice ID) girilmemiş");
    const out: Spoken[] = [];
    for (const s of scenes) {
      const file = `${s.base}.mp3`, meta = `${s.base}.json`;
      // Zamanlama dosyası en son yazılır; varsa ses de tamdır ve ücretli çağrı tekrarlanmaz.
      if (!fs.existsSync(meta)) fs.writeFileSync(meta, JSON.stringify(await elevenLabs(aloud(s), file, voiceId)));
      const words = JSON.parse(fs.readFileSync(meta, "utf8")) as Timed[];
      const duration = await mediaDuration(file);
      out.push({ file, duration, heard: s.text, words: alignWords(s.text, words, duration) });
    }
    return out;
  }
  const items = scenes.map((s) => ({ text: s.text, file: `${s.base}.wav`, say: s.say }));
  const reads = await localVoice(items, voice, pace);
  return Promise.all(items.map(async (it, i) => {
    const duration = await mediaDuration(it.file), { heard, words, pitch, range } = reads[i];
    return { file: it.file, duration, heard, pitch, range, words: alignWords(it.text, words, duration) };
  }));
}

/** Tınısı değişmeden bundan fazla kısaltılan konuşma yapay duyulur. */
export const MAX_STRETCH = 1.12;
/** Okumayı aynı tonla kısaltır; kelime zamanları da aynı oranda kısalır. */
export async function squeeze(x: Spoken, k: number): Promise<Spoken> {
  const file = x.file.replace(/\.wav$/, `-k${Math.round(k * 1000)}.wav`);
  if (!fs.existsSync(file)) {
    await run("ffmpeg", ["-y", "-v", "error", "-i", x.file, "-af", `atempo=${k.toFixed(3)}`, `${file}.part.wav`]);
    fs.renameSync(`${file}.part.wav`, file);
  }
  return { ...x, file, duration: await mediaDuration(file), words: x.words.map((w) => ({ ...w, start: w.start / k, end: w.end / k })) };
}
