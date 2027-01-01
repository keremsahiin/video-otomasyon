import fs from "node:fs";
import { ENV_FILE } from "./paths";

/** Panelden girilebilen gizli anahtarlar. Bu liste dışındaki adlar yazılamaz. */
export const SECRET_KEYS = [
  "CLAUDE_CODE_OAUTH_TOKEN",
  "OPENAI_API_KEY",
  "PEXELS_API_KEY",
  "PIXABAY_API_KEY",
  "ELEVENLABS_API_KEY",
  "ELEVENLABS_VOICE_ID",
  "YOUTUBE_CLIENT_ID",
  "YOUTUBE_CLIENT_SECRET",
  "X_API_KEY",
  "X_API_SECRET",
] as const;
/** Her kanalın kendi hesabına ait anahtarlar; dosyada KANAL_<no>_ önekiyle durur. */
export const ACCOUNT_KEYS = ["YOUTUBE_REFRESH_TOKEN", "INSTAGRAM_USER_ID", "INSTAGRAM_ACCESS_TOKEN", "X_ACCESS_TOKEN", "X_ACCESS_SECRET"] as const;
export type AccountKey = (typeof ACCOUNT_KEYS)[number];
export type SecretKey = (typeof SECRET_KEYS)[number] | `KANAL_${number}_${AccountKey}` | `SERVIS_${number}_ANAHTAR`;
export const accountKey = (channelId: number, key: AccountKey): SecretKey => `KANAL_${channelId}_${key}`;
export const serviceKey = (id: number): SecretKey => `SERVIS_${id}_ANAHTAR`;
export const isSecretKey = (k: string): k is SecretKey =>
  (SECRET_KEYS as readonly string[]).includes(k) || /^SERVIS_\d+_ANAHTAR$/.test(k) || ACCOUNT_KEYS.some((a) => new RegExp(`^KANAL_\\d+_${a}$`).test(k));

function readAll(): Record<string, string> {
  if (!fs.existsSync(ENV_FILE)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(ENV_FILE, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return out;
}

/** Dosya her seferinde okunur; panelden girilen anahtar işçiyi yeniden başlatmadan geçerli olur. */
export function secret(key: SecretKey): string | undefined {
  return readAll()[key] || undefined;
}

export function setSecret(key: SecretKey, value: string) {
  if (!isSecretKey(key)) throw new Error("Bilinmeyen anahtar adı");
  const clean = value.trim();
  if (/[\r\n]/.test(clean)) throw new Error("Anahtar tek satır olmalı");
  const all = readAll();
  if (clean) all[key] = clean;
  else delete all[key];
  const body = Object.entries(all).map(([k, v]) => `${k}=${v}`).join("\n") + "\n";
  // İşçi aynı anda okuyabilir; yarım dosya görmesin diye yeni dosya hazır olunca yerine geçer.
  const tmp = `${ENV_FILE}.part`;
  fs.writeFileSync(tmp, body, { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, ENV_FILE);
}

export const has = (key: SecretKey) => Boolean(secret(key));
