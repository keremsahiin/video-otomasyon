import path from "node:path";
import fs from "node:fs";

/** Proje kökü. Panel ve işçi her zaman proje klasöründen başlatılır. */
export const ROOT = process.env.OTOMASYON_KOK ?? process.cwd();
export const DATA = process.env.OTOMASYON_VERI ?? path.join(ROOT, "data");
/** Veritabanı Docker'da kendi diskinde durur: Mac klasöründeki dosyaya iki konteyner birlikte yazınca SQLite hata veriyor. */
export const DB_DIR = process.env.OTOMASYON_DB ?? DATA;
export const VIDEOS = path.join(DATA, "videolar");
export const MODELS = path.join(DATA, "models");
export const MUSIC = path.join(DATA, "muzik");
export const BACKUPS = path.join(DATA, "yedek");
/** Anahtarlar. Eski yeri proje kökündeki `.env`; `Baslat.command` onu `data/gizli` içine taşır. */
const SECRETS = path.join(DATA, "gizli/.env");
export const ENV_FILE = process.env.OTOMASYON_GIZLI ?? (fs.existsSync(SECRETS) ? SECRETS : path.join(ROOT, ".env"));

for (const d of [DATA, DB_DIR, VIDEOS, MODELS, MUSIC, BACKUPS]) fs.mkdirSync(d, { recursive: true });

export function videoDir(id: number) {
  const d = path.join(VIDEOS, String(id));
  fs.mkdirSync(d, { recursive: true });
  return d;
}
