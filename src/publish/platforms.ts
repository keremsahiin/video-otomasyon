import fs from "node:fs";
import { ACCOUNT_KEYS, SECRET_KEYS, accountKey, secret, type AccountKey } from "../core/secrets";
import type { Platform } from "../core/types";
import { oauth1Header } from "./oauth1";

export interface Job { file: string; title: string; description: string; hashtags: string[]; xText: string; credits: string[]; aiImages: boolean }
export interface Published { externalId: string; url: string }
export interface Stats { views: number; likes: number; comments: number; shares: number }
export interface Comment { externalId: string; author: string; text: string; likes: number; createdAt: string }
/** `committing`, paylaşımın geri alınamaz adımından hemen önce çağrılır. Bundan sonraki hatalarda
 *  gönderi platforma ulaşmış olabilir; aynı video iki kez paylaşılmasın diye otomatik yeniden denenmez. */
export interface Adapter {
  publish(j: Job, committing: () => void): Promise<Published>;
  stats(id: string): Promise<Stats>;
  comments(id: string): Promise<Comment[]>;
}

type Key = AccountKey | (typeof SECRET_KEYS)[number];
/** Uygulama anahtarları ortaktır, hesap anahtarları kanala aittir. */
const lookup = (channelId: number, k: Key) => secret((ACCOUNT_KEYS as readonly string[]).includes(k) ? accountKey(channelId, k as AccountKey) : (k as (typeof SECRET_KEYS)[number]));
type Need = (k: Key) => string;
async function call(url: string, init: RequestInit = {}, timeout = 60_000): Promise<any> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeout) });
  const text = await res.text();
  // Adres yazılmaz: bazı isteklerde erişim anahtarı adrestedir ve kayıtlara düşmemeli.
  if (!res.ok) throw new Error(`${new URL(url).hostname} ${res.status}: ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : {};
}
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const fileBody = (f: string) => fs.openAsBlob(f, { type: "video/mp4" });

const AI_NOTE = "Seslendirme yapay zeka ile üretilmiştir.";
const AI_NOTE_IMG = "Seslendirme ve görseller yapay zeka ile üretilmiştir.";
/** Sınırı aşan metinde açıklama kısalır; lisansların istediği fotoğrafçı adları ve yapay zeka notu hep kalır. */
export function caption(j: Pick<Job, "description" | "hashtags" | "credits" | "aiImages">, max = Infinity) {
  const rest = [j.hashtags.map((h) => `#${h}`).join(" "), j.aiImages ? AI_NOTE_IMG : AI_NOTE, j.credits.length ? `Görüntüler:\n${j.credits.join("\n")}` : ""].filter(Boolean).join("\n\n");
  const room = max - rest.length - 2, text = j.description.length > room ? `${j.description.slice(0, Math.max(0, room - 1)).trimEnd()}…` : j.description;
  return [text, rest].filter(Boolean).join("\n\n").slice(0, max === Infinity ? undefined : max);
}

const ytTokens = new Map<string, { token: string; until: number }>();
async function ytToken(need: Need) {
  const refresh = need("YOUTUBE_REFRESH_TOKEN");
  const cached = ytTokens.get(refresh);
  if (cached && cached.until > Date.now()) return cached.token;
  const r = await call("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: need("YOUTUBE_CLIENT_ID"), client_secret: need("YOUTUBE_CLIENT_SECRET"), refresh_token: refresh, grant_type: "refresh_token" }),
  });
  ytTokens.set(refresh, { token: r.access_token, until: Date.now() + (r.expires_in - 120) * 1000 });
  return r.access_token as string;
}
const YT = "https://www.googleapis.com/youtube/v3";
const ytGet = async (need: Need, p: string, q: Record<string, string>) => call(`${YT}/${p}?${new URLSearchParams(q)}`, { headers: { Authorization: `Bearer ${await ytToken(need)}` } });

const youtube = (need: Need): Adapter => ({
  async publish(j, committing) {
    const token = await ytToken(need);
    const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "content-type": "application/json", "x-upload-content-type": "video/mp4", "x-upload-content-length": String(fs.statSync(j.file).size) },
      body: JSON.stringify({
        snippet: { title: j.title.replace(/[<>]/g, "").slice(0, 100), description: caption(j, 4900).replace(/[<>]/g, ""), tags: j.hashtags, defaultLanguage: "tr", defaultAudioLanguage: "tr" },
        status: { privacyStatus: "public", selfDeclaredMadeForKids: false, containsSyntheticMedia: true },
      }),
      signal: AbortSignal.timeout(60_000),
    });
    const loc = init.headers.get("location");
    if (!init.ok || !loc) throw new Error(`YouTube ${init.status}: ${(await init.text()).slice(0, 400)}`);
    committing();
    const r = await call(loc, { method: "PUT", headers: { "content-type": "video/mp4" }, body: await fileBody(j.file) }, 15 * 60_000);
    return { externalId: r.id, url: `https://www.youtube.com/shorts/${r.id}` };
  },
  async stats(id) {
    const s = (await ytGet(need, "videos", { part: "statistics", id })).items?.[0]?.statistics;
    if (!s) throw new Error("Video YouTube'da bulunamadı");
    return { views: Number(s.viewCount ?? 0), likes: Number(s.likeCount ?? 0), comments: Number(s.commentCount ?? 0), shares: 0 };
  },
  async comments(id) {
    const r = await ytGet(need, "commentThreads", { part: "snippet", videoId: id, maxResults: "100", order: "time", textFormat: "plainText" });
    return (r.items ?? []).map((t: any) => {
      const c = t.snippet.topLevelComment;
      return { externalId: c.id, author: c.snippet.authorDisplayName, text: c.snippet.textDisplay, likes: c.snippet.likeCount ?? 0, createdAt: c.snippet.publishedAt };
    });
  },
});

const IG_V = "v27.0";
const igCall = (need: Need) => (p: string, init: RequestInit = {}) =>
  call(`https://graph.facebook.com/${IG_V}/${p}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${need("INSTAGRAM_ACCESS_TOKEN")}` } });
const instagram = (need: Need): Adapter => { const ig = igCall(need); return {
  async publish(j, committing) {
    const user = need("INSTAGRAM_USER_ID");
    const json = { "content-type": "application/json" };
    const box = await ig(`${user}/media`, { method: "POST", headers: json, body: JSON.stringify({ media_type: "REELS", upload_type: "resumable", caption: caption(j, 2200), share_to_feed: true, is_ai_generated: true }) });
    await call(`https://rupload.facebook.com/ig-api-upload/${IG_V}/${box.id}`, {
      method: "POST", headers: { Authorization: `OAuth ${need("INSTAGRAM_ACCESS_TOKEN")}`, offset: "0", file_size: String(fs.statSync(j.file).size) }, body: await fileBody(j.file),
    }, 10 * 60_000);
    for (let i = 0; ; i++) {
      const s = await ig(`${box.id}?fields=status_code,status`);
      if (s.status_code === "FINISHED") break;
      if (s.status_code === "ERROR" || s.status_code === "EXPIRED" || i > 60) throw new Error(`Instagram videoyu işleyemedi: ${s.status ?? s.status_code}`);
      await wait(5);
    }
    committing();
    const m = await ig(`${user}/media_publish`, { method: "POST", headers: json, body: JSON.stringify({ creation_id: box.id }) });
    const link = await ig(`${m.id}?fields=permalink`).catch(() => ({}));
    return { externalId: m.id, url: link.permalink ?? "https://www.instagram.com/" };
  },
  async stats(id) {
    const m = await ig(`${id}?fields=like_count,comments_count`);
    const ins = await ig(`${id}/insights?metric=views,shares`);
    const val = (n: string) => Number(ins.data?.find((d: any) => d.name === n)?.values?.[0]?.value ?? 0);
    return { views: val("views"), likes: m.like_count ?? 0, comments: m.comments_count ?? 0, shares: val("shares") };
  },
  async comments(id) {
    const r = await ig(`${id}/comments?fields=id,username,text,like_count,timestamp&limit=50`);
    return (r.data ?? []).map((c: any) => ({ externalId: c.id, author: c.username ?? "instagram", text: c.text ?? "", likes: c.like_count ?? 0, createdAt: new Date(c.timestamp).toISOString() }));
  },
}; };

const X = "https://api.x.com/2";
const xCall = (need: Need) => (method: string, p: string, init: RequestInit = {}) =>
  call(`${X}/${p}`, {
    ...init, method,
    headers: { ...init.headers, Authorization: oauth1Header(method, `${X}/${p}`, { key: need("X_API_KEY"), secret: need("X_API_SECRET"), token: need("X_ACCESS_TOKEN"), tokenSecret: need("X_ACCESS_SECRET") }) },
  }, 120_000);
const xj = (body: unknown): RequestInit => ({ headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const twitter = (need: Need): Adapter => { const x = xCall(need); return {
  async publish(j, committing) {
    const size = fs.statSync(j.file).size;
    const id = (await x("POST", "media/upload/initialize", xj({ media_type: "video/mp4", total_bytes: size, media_category: "tweet_video" }))).data.id as string;
    const blob = await fileBody(j.file);
    const step = 4 * 1024 * 1024;
    for (let i = 0; i * step < size; i++) {
      const form = new FormData();
      form.set("segment_index", String(i));
      form.set("media", blob.slice(i * step, (i + 1) * step), "parca.mp4");
      await x("POST", `media/upload/${id}/append`, { body: form });
    }
    let info = (await x("POST", `media/upload/${id}/finalize`)).data?.processing_info;
    for (let i = 0; info && info.state !== "succeeded"; i++) {
      if (info.state === "failed" || i > 60) throw new Error(`X videoyu işleyemedi: ${JSON.stringify(info.error ?? info.state)}`);
      await wait(Math.min(30, info.check_after_secs ?? 3));
      info = (await x("GET", `media/upload?command=STATUS&media_id=${id}`)).data?.processing_info;
    }
    committing();
    // Bağlantı içeren gönderi 13 kat pahalı; metindeki adresler çıkarılır.
    const text = j.xText.replace(/https?:\/\/\S+/g, "").trim().slice(0, 270);
    const r = await x("POST", "tweets", xj({ text, media: { media_ids: [id] }, made_with_ai: true }));
    return { externalId: r.data.id, url: `https://x.com/i/status/${r.data.id}` };
  },
  async stats(id) {
    const m = (await x("GET", `tweets/${id}?tweet.fields=public_metrics`)).data?.public_metrics;
    if (!m) throw new Error("Gönderi X'te bulunamadı");
    return { views: m.impression_count ?? 0, likes: m.like_count ?? 0, comments: m.reply_count ?? 0, shares: (m.retweet_count ?? 0) + (m.quote_count ?? 0) };
  },
  async comments(id) {
    const q = new URLSearchParams({ query: `conversation_id:${id} is:reply`, max_results: "50", "tweet.fields": "created_at,public_metrics", expansions: "author_id" });
    const r = await x("GET", `tweets/search/recent?${q.toString().replaceAll("+", "%20")}`);
    const names = new Map((r.includes?.users ?? []).map((u: any) => [u.id, u.username]));
    return (r.data ?? []).map((t: any) => ({ externalId: t.id, author: String(names.get(t.author_id) ?? "x"), text: t.text, likes: t.public_metrics?.like_count ?? 0, createdAt: t.created_at }));
  },
}; };

const NEEDS: Record<Exclude<Platform, "tiktok">, Key[]> = {
  youtube: ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN"],
  instagram: ["INSTAGRAM_USER_ID", "INSTAGRAM_ACCESS_TOKEN"],
  x: ["X_API_KEY", "X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET"],
};
export function adapter(p: Exclude<Platform, "tiktok">, channelId: number): Adapter {
  return { youtube, instagram, x: twitter }[p]((k) => {
    const v = lookup(channelId, k);
    if (!v) throw new Error(`${k} girilmemiş`);
    return v;
  });
}
export const connected = (p: Platform, channelId: number) => p !== "tiktok" && NEEDS[p].every((k) => Boolean(lookup(channelId, k)));
