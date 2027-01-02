import { atomic, channel, db, now, video } from "./db";
import { OPEN, addNote, isRole } from "./crew";
import { UserError } from "./errors";
import { post } from "./trace";
import type { Lesson, Message, Role } from "./types";

const toMessage = (r: any): Message => ({ ...r, changes: JSON.parse(r.changes) });
export const messages = (videoId: number): Message[] => db().prepare("SELECT * FROM agent_messages WHERE video_id = ? ORDER BY id").all(videoId).map(toMessage);
export const lastMessages = (videoId: number, limit: number): Message[] => db().prepare("SELECT * FROM agent_messages WHERE video_id = ? ORDER BY id DESC LIMIT ?").all(videoId, limit).map(toMessage).reverse();
const message = (id: number) => { const r = db().prepare("SELECT * FROM agent_messages WHERE id = ?").get(id); return r ? toMessage(r) : null; };

/** Kullanıcının gruba yazdığı söz; cevabı işçi yazdırır. */
export const writeToTeam = (videoId: number, text: string, to: string): string => atomic(() => {
  const v = video(videoId);
  if (!v) throw new UserError("Video bulunamadı.");
  if (!channel(v.channel_id).team) throw new UserError("Tam ekip kapalı, cevap verecek agent yok. Kanal ayarlarından açabilirsiniz.");
  if (to && !isRole(to)) throw new UserError("Bilinmeyen agent.");
  post(videoId, { by_agent: "siz", to_agent: to as Role | "", kind: "haber", text });
  return "Sözünüz ekibe iletildi.";
});
/** Yanıt bekleyen en eski söz. */
export const unanswered = (): Message | null => {
  const r = db().prepare("SELECT * FROM agent_messages WHERE by_agent = 'siz' AND answered_at IS NULL AND (retry_at IS NULL OR retry_at <= ?) ORDER BY id LIMIT 1").get(now());
  return r ? toMessage(r) : null;
};
export const answered = (id: number) => db().prepare("UPDATE agent_messages SET answered_at = ?, error = NULL WHERE id = ?").run(now(), id);
/** Yanıt verilemedi. Hak dolduysa veya bağlantı yoksa beklenir; başka hatada üç kez denenir. */
export function unansweredBecause(m: Message, why: string, temporary: boolean) {
  const { attempts } = db().prepare("UPDATE agent_messages SET attempts = attempts + ?, error = ?, retry_at = ? WHERE id = ? RETURNING attempts").get(Number(!temporary), why, new Date(Date.now() + (temporary ? 10 * 60_000 : 20_000)).toISOString(), m.id) as { attempts: number };
  if (attempts >= 3) db().prepare("UPDATE agent_messages SET answered_at = ? WHERE id = ?").run(now(), m.id);
}

/** Hazır videoda ekibin önerdiği değişikliği kullanıcı onaylayınca üretim yeniden başlar. */
export const applyChanges = (id: number): string => atomic(() => {
  const m = message(id), v = m && video(m.video_id);
  if (!m?.changes.length || !v) throw new UserError("Uygulanacak değişiklik bulunamadı.");
  if (m.applied_at) throw new UserError("Bu değişiklik zaten uygulandı.");
  if (!OPEN.includes(v.status)) throw new UserError("Bu videoda ekip artık çalışmıyor.");
  const ready = v.status === "onay_bekliyor";
  for (const c of m.changes) addNote(v.id, c.to, c.scene, c.text);
  db().prepare("UPDATE agent_messages SET applied_at = ? WHERE id = ?").run(now(), id);
  return ready ? "Değişiklik ekibe verildi, video yeniden üretiliyor." : "Değişiklik ekibe verildi, sıradaki taslakta uygulanacak.";
});

/** Kanal başına bir agent'ın hatırladığı en çok ders. */
export const MOST_LESSONS = 10;
export const lessons = (channelId?: number) => db().prepare(`SELECT * FROM agent_lessons ${channelId ? "WHERE channel_id = ?" : ""} ORDER BY id`).all(...(channelId ? [channelId] : [])) as unknown as Lesson[];
export const learn = (channelId: number, videoId: number, agent: Role, text: string, replaces = 0) => atomic(() => {
  // Yalnız kendi dersinin yerine yenisini yazabilir.
  db().prepare("DELETE FROM agent_lessons WHERE id = ? AND agent = ? AND channel_id = ?").run(replaces, agent, channelId);
  db().prepare("INSERT INTO agent_lessons (channel_id, agent, text, video_id, at) VALUES (?, ?, ?, ?, ?)").run(channelId, agent, text, videoId, now());
  db().prepare("DELETE FROM agent_lessons WHERE channel_id = ? AND agent = ? AND id NOT IN (SELECT id FROM agent_lessons WHERE channel_id = ? AND agent = ? ORDER BY id DESC LIMIT ?)").run(channelId, agent, channelId, agent, MOST_LESSONS);
});
export const forget = (id: number): string => {
  if (!db().prepare("DELETE FROM agent_lessons WHERE id = ?").run(id).changes) throw new UserError("Bu ders zaten silinmiş.");
  return "Ders silindi, sonraki videolarda hatırlanmayacak.";
};
/** Agent'ın isteminde hatırlatılan dersler. */
export function remembers(channelId: number, r: Role): string {
  const l = lessons(channelId).filter((x) => x.agent === r);
  return l.length ? `\nÖnceki videolardan çıkardığın dersler (kanal sahibinin isteğiyle çelişirse istek geçerlidir):\n${l.map((x) => `- ${x.text}`).join("\n")}` : "";
}
