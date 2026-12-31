import fs from "node:fs";
import path from "node:path";
import { channel, db, duePosts, localDay, log, now, posts, updatePost, updateVideo, video } from "../core/db";
import { videoDir } from "../core/paths";
import { notify } from "../core/notify";
import type { Post } from "../core/types";
import { spreadOverdue } from "./schedule";
import { adapter, connected, type Job } from "./platforms";

export function jobFor(videoId: number): Job {
  const v = video(videoId)!;
  const dir = videoDir(videoId);
  const k = JSON.parse(fs.readFileSync(path.join(dir, "kunye.json"), "utf8"));
  return { file: path.join(dir, v.file!), title: v.title, description: v.description, hashtags: v.hashtags, xText: v.x_text, credits: k.credits, aiImages: k.aiImages };
}

export function refreshVideoStatus(videoId: number) {
  if (posts(videoId).some((p) => p.status === "yayinda")) updateVideo(videoId, { status: "yayinda" });
}

export async function publishDue() {
  spreadOverdue();
  for (const p of duePosts()) {
    const ch = channel(video(p.video_id)!.channel_id);
    if (p.platform === "tiktok" || !connected(p.platform, ch.id)) { updatePost(p.id, { status: "elle" }); continue; }
    // Kanalda bu arada platform kapatıldıysa gönderi paylaşılmaz.
    if (!ch.platforms.includes(p.platform)) { updatePost(p.id, { status: "elle" }); continue; }
    const claimed = db().prepare("UPDATE posts SET status = 'gonderiliyor', attempts = attempts + 1, error = NULL WHERE id = ? AND status = 'bekliyor'").run(p.id).changes;
    if (!claimed) continue;
    let committed = false;
    try {
      const r = await adapter(p.platform, ch.id).publish(jobFor(p.video_id), () => { committed = true; });
      updatePost(p.id, { status: "yayinda", published_at: now(), external_id: r.externalId, url: r.url });
      refreshVideoStatus(p.video_id);
      log("bilgi", `${p.platform}: paylaşıldı ${r.url}`, p.video_id);
    } catch (e) {
      const msg = (e as Error).message;
      const again = !committed && p.attempts + 1 < 3;
      updatePost(p.id, {
        status: again ? "bekliyor" : "hata", uncertain: committed ? 1 : 0,
        retry_at: again ? new Date(Date.now() + (p.attempts + 1) * 10 * 60_000).toISOString() : null,
        error: committed ? `Gönderi platforma ulaşmış olabilir. Tekrar denemeden önce hesabı kontrol edin. (${msg})` : msg,
      });
      log("hata", `${p.platform}: ${again ? "paylaşılamadı, yeniden denenecek" : "paylaşılamadı"}: ${msg}`, p.video_id);
      if (!again) await notify("Paylaşım yapılamadı", `${p.platform}: ${video(p.video_id)!.title}`);
    }
  }
}

/** Yarıda kesilen paylaşımların sonucu bilinmez; kullanıcı kontrol etsin diye hataya alınır. */
export function recoverPosts() {
  db().prepare("UPDATE posts SET status = 'hata', uncertain = 1, error = 'Paylaşım sırasında uygulama kapandı. Tekrar denemeden önce hesabı kontrol edin.' WHERE status = 'gonderiliyor'").run();
}

export async function refreshStats() {
  const old = new Date(Date.now() - 3 * 3600_000).toISOString();
  const month = new Date(Date.now() - 30 * 86400_000).toISOString();
  const list = db().prepare("SELECT * FROM posts WHERE status = 'yayinda' AND external_id IS NOT NULL AND published_at > ? AND (stats_at IS NULL OR stats_at < ?) ORDER BY stats_at, id LIMIT 20").all(month, old) as unknown as Post[];
  for (const p of list) {
    const channelId = video(p.video_id)!.channel_id;
    if (p.platform === "tiktok" || !connected(p.platform, channelId)) { updatePost(p.id, { stats_at: now() }); continue; }
    const a = adapter(p.platform, channelId);
    try {
      const s = await a.stats(p.external_id!);
      updatePost(p.id, s);
      db().prepare("INSERT INTO stat_history VALUES (?, ?, ?, ?, ?) ON CONFLICT(post_id, day) DO UPDATE SET views = excluded.views, likes = excluded.likes, comments = excluded.comments")
        .run(p.id, localDay(), s.views, s.likes, s.comments);
      if (s.comments > 0 && s.comments !== p.comments)
        for (const c of await a.comments(p.external_id!))
          db().prepare("INSERT INTO comments (post_id, external_id, author, text, likes, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(post_id, external_id) DO UPDATE SET likes = excluded.likes, text = excluded.text")
            .run(p.id, c.externalId, c.author, c.text, c.likes, c.createdAt);
    } catch (e) {
      log("uyari", `${p.platform}: istatistik alınamadı: ${(e as Error).message}`, p.video_id);
    }
    updatePost(p.id, { stats_at: now() });
  }
}
