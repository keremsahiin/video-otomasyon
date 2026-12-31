import crypto from "node:crypto";
import { accountKey, secret, setSecret } from "@/src/core/secrets";
import { channels, setSetting, setting } from "@/src/core/db";

export const dynamic = "force-dynamic";
const REDIRECT = "http://127.0.0.1:4300/api/youtube";
const SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.force-ssl"].join(" ");
const back = (msg: string, kanal: number, ok = false) => Response.redirect(`http://127.0.0.1:4300/baglantilar?${new URLSearchParams({ kanal: String(kanal), [ok ? "mesaj" : "hata"]: msg })}`);

/** YouTube izni: parametresiz açılınca Google'a yönlendirir, Google `code` ile buraya döner. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  // İzin hangi kanaldan istendiyse dönüşte o kanala yazılır.
  const saved = setting("youtube_state")?.split(":") ?? [];
  const wanted = Number(q.get("kanal") ?? saved[1]);
  const kanal = channels().find((c) => c.id === wanted)?.id ?? channels()[0].id;
  const id = secret("YOUTUBE_CLIENT_ID"), sec = secret("YOUTUBE_CLIENT_SECRET");
  if (!id || !sec) return back("Önce YouTube istemci kimliğini ve gizli anahtarını kaydedin.", kanal);
  if (q.has("error")) return back("YouTube izni verilmedi.", kanal);
  const code = q.get("code");
  if (!code) {
    const state = crypto.randomBytes(16).toString("hex");
    setSetting("youtube_state", `${state}:${kanal}`);
    return Response.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
      client_id: id, redirect_uri: REDIRECT, response_type: "code", scope: SCOPES, access_type: "offline", prompt: "consent", state,
    }));
  }
  if (!saved[0] || q.get("state") !== saved[0]) return back("Güvenlik kontrolü tutmadı, yeniden deneyin.", kanal);
  setSetting("youtube_state", "");
  let j: { refresh_token?: string; error_description?: string };
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", body: new URLSearchParams({ code, client_id: id, client_secret: sec, redirect_uri: REDIRECT, grant_type: "authorization_code" }), signal: AbortSignal.timeout(30_000),
    });
    j = await res.json();
  } catch { return back("Google'a ulaşılamadı, internet bağlantısını kontrol edip yeniden deneyin.", kanal); }
  if (!j.refresh_token) return back(`YouTube bağlanamadı: ${j.error_description ?? "Google izin anahtarı döndürmedi"}`, kanal);
  setSecret(accountKey(kanal, "YOUTUBE_REFRESH_TOKEN"), j.refresh_token);
  return back("YouTube bağlandı.", kanal, true);
}
