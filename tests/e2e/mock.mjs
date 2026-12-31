// İşçiye önceden yüklenir: Claude'u ve dış servisleri taklit eder. Ses, kurgu ve veritabanı gerçektir.
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { execFileSync } from "node:child_process";

const dir = process.env.E2E_DIR;
const record = (o) => fs.appendFileSync(path.join(dir, "cagrilar.jsonl"), JSON.stringify(o) + "\n");
globalThis.__claude = (prompt, schema) => {
  const keys = Object.keys(schema.properties);
  record({ claude: keys.join(","), prompt: prompt.slice(0, 3000), anahtar: process.env.ANTHROPIC_API_KEY ?? null });
  const topic = prompt.match(/^Konu: .*/m)?.[0] ?? "";
  if (/BOZUK/.test(topic)) return { hata: "deneme hatası" };
  if (/KOTA/.test(topic)) return { hata: "usage limit reached" };
  if (keys.includes("topic")) return { topic: `Seçilen konu ${Date.now()}`, angle: "Merak" };
  if (keys.includes("problems")) return { problems: [] };
  if (keys.includes("facts")) return { facts: [1, 2, 3].map((i) => ({ claim: `Bilgi ${i}`, url: "https://kaynak.example/a" })) };
  const s = (narration, visual, o = {}) => ({ narration, visual, headline: "", number_value: null, number_prefix: "", number_suffix: "", items: [], search_query: "", image_prompt: "", ...o });
  const changed = /<istek>/.test(prompt);
  return {
    title: changed ? "Değişen başlık" : "Deneme başlığı", hook: "Açılış yazısı",
    scenes: [
      s("Ahtapotların tam üç kalbi var ve kanları mavi.", "gorsel", { image_prompt: "octopus" }),
      s(changed ? "Yüzerken bu kalplerden biri tamamen duruyor, bu yeni cümle." : "Yüzerken bu kalplerden biri duruyor.", "stok", { search_query: "octopus swimming", headline: "Biri duruyor" }),
      s("Kollarında ise 2 yüz milyondan fazla sinir hücresi bulunuyor.", "buyuk_sayi", { number_value: 200, number_suffix: " milyon", headline: "Kollardaki sinir hücresi" }),
    ],
    description: "Açıklama metni.", hashtags: ["#ahtapot", "deniz canlısı"], x_text: "X metni", sources: [{ claim: "Üç kalp", url: "https://kaynak.example/a" }],
  };
};
registerHooks({
  resolve: (spec, ctx, next) => (spec === "@anthropic-ai/claude-agent-sdk" ? { url: "taklit:claude", shortCircuit: true } : next(spec, ctx)),
  load: (url, ctx, next) => (url === "taklit:claude" ? {
    format: "module", shortCircuit: true,
    source: `export async function* query({ prompt, options }) {
      if (options.env.ANTHROPIC_API_KEY) throw new Error("API anahtarı sızdı");
      if (options.tools.some((t) => !["WebSearch", "WebFetch"].includes(t))) throw new Error("Fazla araç açık");
      const r = globalThis.__claude(prompt, options.outputFormat.schema);
      yield r.hata ? { type: "result", subtype: "error_during_execution", is_error: true, errors: [r.hata] } : { type: "result", subtype: "success", is_error: false, structured_output: r };
    }` } : next(url, ctx)),
});

const jpg = path.join(dir, "g.jpg"), mp4 = path.join(dir, "s.mp4");
if (!fs.existsSync(mp4)) {
  execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1024x1536", "-frames:v", "1", jpg]);
  execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1080x1920:r=30", "-t", "2", "-pix_fmt", "yuv420p", mp4]);
}
const real = globalThis.fetch;
const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers });
let views = 100;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url), h = new URL(u).hostname;
  if (h === "127.0.0.1" || h === "localhost") return real(url, init);
  record({ url: u, method: init.method ?? "GET", auth: new Headers(init.headers).get("authorization")?.slice(0, 40), body: typeof init.body === "string" ? init.body.slice(0, 2000) : undefined });
  if (h === "api.openai.com") return json({ data: [{ b64_json: fs.readFileSync(jpg).toString("base64") }] });
  if (h === "api.pexels.com") return json({ videos: [{ id: 1, duration: 2, user: { name: "Ada" }, video_files: [{ link: "https://dosya.example/s.mp4", width: 1080, height: 1920, file_type: "video/mp4" }] }] });
  if (h === "dosya.example") return new Response(fs.readFileSync(mp4));
  if (h === "oauth2.googleapis.com" && String(init.body).includes("authorization_code")) return String(init.body).includes("code=gecerli") ? json({ refresh_token: "yeni-izin" }) : json({ error_description: "Kod geçersiz" }, 400);
  if (h === "oauth2.googleapis.com") return json({ access_token: "at", expires_in: 3600 });
  if (u.includes("uploadType=resumable")) return json({}, 200, { location: "https://yukle.example/1" });
  if (h === "yukle.example") return json({ id: "yt1" });
  if (u.includes("/youtube/v3/videos?")) return json({ items: [{ statistics: { viewCount: String((views += 50)), likeCount: "7", commentCount: "1" } }] });
  if (u.includes("commentThreads")) return json({ items: [{ snippet: { topLevelComment: { id: "c1", snippet: { authorDisplayName: "Ali", textDisplay: "<b>Harika</b> video", likeCount: 1, publishedAt: new Date().toISOString() } } } }] });
  if (h === "graph.facebook.com") return fs.existsSync(path.join(dir, "ig-hata")) ? json({ error: { message: "Invalid token" } }, 400)
    : u.endsWith("/media") ? json({ id: "box" }) : u.includes("status_code") ? json({ status_code: "FINISHED" }) : u.endsWith("/media_publish") ? json({ id: "ig1" }) : u.includes("permalink") ? json({ permalink: "https://www.instagram.com/reel/a/" }) : u.includes("insights") ? json({ data: [{ name: "views", values: [{ value: 30 }] }] }) : json({ like_count: 3, comments_count: 0 });
  if (h === "rupload.facebook.com") return json({ success: true });
  if (h === "api.x.com") return u.endsWith("/tweets") ? json({ error: "sunucu" }, 503) : json({ data: { id: "m1" } });
  throw new Error(`Taklit edilmeyen adres: ${u}`);
};
