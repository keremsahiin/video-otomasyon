import fs from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

/** Wikimedia, iletişim adresi vermeyen araçlara dakikada 10, verenlere 200 istek hakkı tanır.
 *  Repo adresi kullanıcının onayıyla ve yalnız Wikimedia sunucularına gönderilir. */
export const agent = (url: string) => (/(^|\.)(wikimedia|wikipedia|wikidata)\.org$/.test(new URL(url).hostname) ? "video-otomasyon/1.1 (https://github.com/keremsahiin/video-otomasyon)" : "video-tool/1.0");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Açık veri kaynaklarına peş peşe değil, sırayla ve aralıklı gidilir. */
const last = new Map<string, number>();
async function turn(host: string, gap: number) {
  const at = Math.max(Date.now(), (last.get(host) ?? 0) + gap);
  last.set(host, at);
  await wait(Math.max(0, at - Date.now()));
}

/** Günlük hakkı dolan kaynak, söylediği süre geçene kadar yeniden sorulmaz. */
const closed = new Map<string, number>();

/** Ücretsiz kaynaklar yoğunken 429 veya geçici hata verir; birkaç kez aralıkla denenir. */
export async function openJson(url: string, tries = 3, headers: Record<string, string> = {}): Promise<any> {
  const host = new URL(url).hostname;
  if ((closed.get(host) ?? 0) > Date.now()) throw new Error(`${host} yanıt vermedi (kullanım sınırı)`);
  let why = "", pause = 0;
  for (let i = 0; i < tries; i++) {
    if (i) await wait(Math.max(pause, i * 2500));
    await turn(host, 900);
    try {
      const res = await fetch(url, { headers: { "user-agent": agent(url), ...headers }, signal: AbortSignal.timeout(20_000) });
      const text = await res.text();
      if (!res.ok) { why = String(res.status); pause = (Number(res.headers.get("retry-after")) || 0) * 1000; if (pause > 45_000) { closed.set(host, Date.now() + pause); break; } if (res.status < 500 && res.status !== 429) break; continue; }
      const r = JSON.parse(text);
      if (r.error) { why = r.error.code ?? "hata"; continue; }
      return r;
    } catch (e) { why = (e as Error).message; }
  }
  throw new Error(`${host} yanıt vermedi (${why})`);
}

export async function download(url: string, file: string, headers: Record<string, string> = { "user-agent": agent(url) }, seconds = 180) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(seconds * 1000) });
  if (!res.ok || !res.body) throw new Error(`İndirme başarısız: ${res.status}`);
  await pipeline(Readable.fromWeb(res.body as any), fs.createWriteStream(`${file}.part`));
  fs.renameSync(`${file}.part`, file);
}
