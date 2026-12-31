import { channel, createPost, db, log, updateVideo, video } from "../core/db";
import { UserError } from "../core/errors";
import type { Channel } from "../core/types";
import { connected } from "./platforms";

const minutes = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };

/** Yayın aralığını günlük sayıya böler, dolu olmayan ilk saati döndürür. */
export function nextSlot(ch: Pick<Channel, "publish_start" | "publish_end" | "daily_count">, taken: string[], from = new Date()): Date {
  const start = minutes(ch.publish_start), end = Math.max(start + 1, minutes(ch.publish_end));
  const n = Math.max(1, ch.daily_count), gap = (end - start) / n;
  const busy = taken.map((t) => new Date(t).getTime());
  for (let day = 0; day < 120; day++)
    for (let i = 0; i < n; i++) {
      const d = new Date(from);
      d.setDate(d.getDate() + day);
      d.setHours(0, 0, 0, 0);
      d.setMinutes(Math.round(start + gap * (i + 0.5)));
      if (d.getTime() < from.getTime() + 60_000) continue;
      if (busy.every((b) => Math.abs(b - d.getTime()) >= (gap * 60_000) / 2)) return d;
    }
  throw new Error("Takvimde boş yer bulunamadı");
}

function atomic<T>(job: () => T): T {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try { const r = job(); d.exec("COMMIT"); return r; } catch (e) { d.exec("ROLLBACK"); throw e; }
}
const freeSlot = (ch: Channel, except: number) => nextSlot(ch, (db().prepare("SELECT scheduled_at t FROM videos WHERE channel_id = ? AND scheduled_at IS NOT NULL AND id <> ?").all(ch.id, except) as { t: string }[]).map((r) => r.t)).toISOString();

/** Bilgisayar kapalıyken saati geçen videolar açılışta peş peşe paylaşılmasın diye boş saatlere yayılır. */
export function spreadOverdue() {
  const limit = new Date(Date.now() - 2 * 3600_000).toISOString();
  const late = db().prepare("SELECT DISTINCT video_id id FROM posts WHERE status = 'bekliyor' AND attempts = 0 AND scheduled_at < ? ORDER BY scheduled_at, video_id").all(limit) as { id: number }[];
  for (const { id } of late) {
    const at = freeSlot(channel(video(id)!.channel_id), id);
    if (reschedule(id, new Date(at))) log("uyari", `Paylaşım saati geçmişti, ${new Date(at).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })} saatine taşındı`, id);
  }
}

/** Onay: yalnızca onay bekleyen video bir kez onaylanabilir; çift tıklama ikinci paylaşım açmaz. */
export function approve(id: number) {
  const at = atomic(() => {
    if (!db().prepare("UPDATE videos SET status = 'onaylandi' WHERE id = ? AND status = 'onay_bekliyor'").run(id).changes) return null;
    const ch = channel(video(id)!.channel_id);
    if (!ch.platforms.length) throw new UserError("Kanalda paylaşılacak yer seçili değil. Kanal ayarlarından en az birini seçin.");
    const t = freeSlot(ch, id);
    updateVideo(id, { scheduled_at: t });
    for (const p of ch.platforms) createPost(id, p, t, p === "tiktok" || !connected(p, ch.id) ? "elle" : "bekliyor");
    return t;
  });
  if (at) log("bilgi", `Onaylandı, ${new Date(at).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })} için planlandı`, id);
}

const PENDING = "(status IN ('bekliyor', 'elle') OR (status = 'hata' AND uncertain = 0))";

/** Onayı geri alır. Bir platforma çıkmış veya çıkmış olabilecek gönderi varsa yalnız bekleyenler iptal
 *  edilir; video onay kuyruğuna dönerse aynı gönderi ikinci kez paylaşılabilirdi. */
export function cancelPlan(id: number): "geri_alindi" | "kalanlar_iptal" | "iptal_edilemez" {
  const { result, back } = atomic(() => {
    const d = db();
    const removed = d.prepare(`DELETE FROM posts WHERE video_id = ? AND ${PENDING}`).run(id).changes;
    const left = (d.prepare("SELECT count(*) n FROM posts WHERE video_id = ?").get(id) as { n: number }).n;
    const back = left ? 0 : d.prepare("UPDATE videos SET status = 'onay_bekliyor', scheduled_at = NULL WHERE id = ? AND status = 'onaylandi'").run(id).changes;
    return { back, result: back ? "geri_alindi" as const : removed ? "kalanlar_iptal" as const : "iptal_edilemez" as const };
  });
  if (back) log("bilgi", "Plan iptal edildi, video onay kuyruğuna döndü", id);
  return result;
}

export function reschedule(id: number, at: Date): boolean {
  if (!(at.getTime() > Date.now())) throw new UserError("Geçmiş bir saat seçilemez");
  const iso = at.toISOString();
  const changed = db().prepare("UPDATE posts SET scheduled_at = ?, retry_at = NULL WHERE video_id = ? AND status IN ('bekliyor', 'elle')").run(iso, id).changes;
  if (changed) updateVideo(id, { scheduled_at: iso });
  return Boolean(changed);
}
