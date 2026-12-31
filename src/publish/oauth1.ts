import crypto from "node:crypto";

const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** OAuth 1.0a imzası (HMAC-SHA1). JSON ve multipart gövdeler imzaya girmez, sorgu parametreleri girer. */
export function oauth1Header(
  method: string, url: string,
  k: { key: string; secret: string; token: string; tokenSecret: string },
  fixed?: { nonce: string; timestamp: string }, bodyParams: Record<string, string> = {},
) {
  const u = new URL(url);
  const o: Record<string, string> = {
    oauth_consumer_key: k.key, oauth_nonce: fixed?.nonce ?? crypto.randomBytes(16).toString("hex"), oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: fixed?.timestamp ?? String(Math.floor(Date.now() / 1000)), oauth_token: k.token, oauth_version: "1.0",
  };
  const params = [...Object.entries(o), ...u.searchParams.entries(), ...Object.entries(bodyParams)]
    .map(([a, b]) => [enc(a), enc(b)]).sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : 1)).map((p) => p.join("=")).join("&");
  const base = [method.toUpperCase(), enc(u.origin + u.pathname), enc(params)].join("&");
  o.oauth_signature = crypto.createHmac("sha1", `${enc(k.secret)}&${enc(k.tokenSecret)}`).update(base).digest("base64");
  return "OAuth " + Object.entries(o).map(([a, b]) => `${enc(a)}="${enc(b)}"`).join(", ");
}
