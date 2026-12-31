import { UserError } from "../core/errors";
import type { Platform } from "../core/types";

const HOSTS: Record<Platform, RegExp> = {
  youtube: /(^|\.)(youtube\.com|youtu\.be)$/, instagram: /(^|\.)instagram\.com$/, x: /(^|\.)(x|twitter)\.com$/, tiktok: /(^|\.)tiktok\.com$/,
};
const NAMES: Record<Platform, string> = { youtube: "YouTube", instagram: "Instagram", x: "X", tiktok: "TikTok" };

/** Elle girilen gönderi linki. YouTube ve X linkinden gönderi kimliği de çıkar, böylece istatistiği alınabilir. */
export function parseLink(platform: Platform, raw: string): { url: string; externalId: string | null } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new UserError("Link geçerli değil. https:// ile başlayan tam adresi yapıştırın."); }
  if (u.protocol !== "https:" || !HOSTS[platform].test(u.hostname)) throw new UserError(`Bu link ${NAMES[platform]} adresi değil.`);
  const id = platform === "youtube"
    ? (u.hostname.endsWith("youtu.be") ? u.pathname.slice(1) : (u.searchParams.get("v") ?? u.pathname.match(/^\/shorts\/([\w-]+)/)?.[1]))
    : platform === "x" ? u.pathname.match(/\/status\/(\d+)/)?.[1] : null;
  return { url: u.href, externalId: id && /^[\w-]+$/.test(id) ? id : null };
}
