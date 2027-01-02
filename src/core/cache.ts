import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA } from "./paths";

const KEEP = 24 * 3600_000;
/** Arama sonuçları 24 saat saklanır: ücretsiz kaynakların günlük hakkı aynı soruyla bitmez, Pixabay bunu ayrıca şart koşar.
 *  Boş sonuç saklanmaz; anahtar sonradan girilmiş olabilir. */
export const remembered = <T>(name: string, ask: (q: string) => Promise<T[]>) => async (q: string): Promise<T[]> => {
  const dir = path.join(DATA, "onbellek"), file = path.join(dir, `${crypto.createHash("sha1").update(`${name} ${q.trim().toLowerCase()}`).digest("hex").slice(0, 20)}.json`);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); try { if (Date.now() - fs.statSync(p).mtimeMs > KEEP) fs.rmSync(p, { force: true }); } catch {} }
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  const r = await ask(q);
  if (r.length) { const part = `${file}.${crypto.randomUUID()}.part`; fs.writeFileSync(part, JSON.stringify(r)); fs.renameSync(part, file); }
  return r;
};
