import path from "node:path";
import fs from "node:fs";

/** Proje kökü. Panel ve işçi her zaman proje klasöründen başlatılır. */
export const ROOT = process.env.OTOMASYON_KOK ?? process.cwd();
export const DATA = process.env.OTOMASYON_VERI ?? path.join(ROOT, "data");
export const VIDEOS = path.join(DATA, "videolar");
export const MODELS = path.join(DATA, "models");
export const MUSIC = path.join(DATA, "muzik");
export const BACKUPS = path.join(DATA, "yedek");
export const ENV_FILE = process.env.OTOMASYON_GIZLI ?? path.join(ROOT, ".env");

for (const d of [DATA, VIDEOS, MODELS, MUSIC, BACKUPS]) fs.mkdirSync(d, { recursive: true });

export function videoDir(id: number) {
  const d = path.join(VIDEOS, String(id));
  fs.mkdirSync(d, { recursive: true });
  return d;
}
