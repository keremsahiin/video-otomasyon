import { atomic, channel, db, log, now, updateVideo, video } from "./db";
import { UserError } from "./errors";
import { type Agent, type AgentNote, CRITICS, type Role, type Run, type TeamNote, type Video, WORKERS, type Worker, draftNo } from "./types";

type Row = Record<string, unknown>;
export const isWorker = (a: string): a is Worker => (WORKERS as readonly string[]).includes(a);
export const isRole = (a: string): a is Role => isWorker(a) || (CRITICS as readonly string[]).includes(a);

export const runs = (videoId: number) => db().prepare("SELECT * FROM agent_runs WHERE video_id = ? ORDER BY id").all(videoId) as unknown as Run[];
export const run = (id: number) => db().prepare("SELECT * FROM agent_runs WHERE id = ?").get(id) as unknown as Run | undefined;
export const recentRuns = (limit: number) => db().prepare("SELECT * FROM agent_runs WHERE agent <> 'siz' ORDER BY id DESC LIMIT ?").all(limit) as unknown as Run[];
export const notesOf = (videoId: number) => db().prepare("SELECT * FROM agent_notes WHERE video_id = ? ORDER BY id").all(videoId) as unknown as AgentNote[];

/** Kullanıcının yaptığı iş de aynı geçmişte durur. `change`: bundan sonrası yeni bir değişiklik turudur; başlamamış turun sonraki notları da onun başına yazılır. */
export function event(videoId: number, text: string, result = "", change = false, first = change) {
  const v = video(videoId);
  if (!v) return;
  const round = (db().prepare("SELECT count(*) n FROM agent_runs WHERE video_id = ? AND agent = 'siz' AND claude = 1").get(videoId) as { n: number }).n + Number(change);
  db().prepare("INSERT INTO agent_runs (video_id, round, draft, agent, task, status, result, claude, at, started_at, ended_at) VALUES (?, ?, ?, 'siz', ?, 'bitti', ?, ?, ?, ?, ?)")
    .run(videoId, round, first ? 1 : v.team ? draftNo(v.team) : v.repaired + 1, text, result, Number(change), now(), now(), now());
}

/** İşçiye verilmeyi bekleyen notlar. Sıraya alınmış olanlar `team.todo` içindedir, bir daha verilmez. */
export function waitingNotes(v: Video): TeamNote[] {
  const taken = new Set(v.team?.todo.map((n) => n.note));
  return notesOf(v.id).filter((n) => isWorker(n.agent) && !n.used_at && !n.run_id && !taken.has(n.id))
    .map((n) => ({ by: "siz", to: n.agent as Worker, scene: n.scene, issue: n.text, fix: "", serious: true, note: n.id }));
}
export function usedNotes(ids: (number | undefined)[]) {
  for (const id of ids) if (id) db().prepare("UPDATE agent_notes SET used_at = coalesce(used_at, ?) WHERE id = ?").run(now(), id);
}
/** Denetçi ve izleyiciye yazılan not, videonun sonraki bütün izlemelerinde geçerlidir. */
export function standing(videoId: number, r: Role): string {
  const l = notesOf(videoId).filter((n) => n.agent === r && !n.run_id);
  return l.length ? `\nKanal sahibinin bu videoda sana notu (önceliklidir):\n${l.map((n) => `- ${n.scene ? `Sahne ${n.scene}: ` : ""}${n.text}`).join("\n")}` : "";
}
export const useStanding = (videoId: number, r: Role) => usedNotes(notesOf(videoId).filter((n) => n.agent === r && !n.run_id).map((n) => n.id));

const NAMES: Partial<Record<Agent, string>> = { fotograf: "Fotoğrafçıya", video: "Videocuya", metin: "Metin yazarına", ses: "Seslendirme yönetmenine", kurgu: "Kurgucuya", denetci1: "1. denetçiye", denetci2: "2. denetçiye", izleyici: "İzleyiciye" };
export const OPEN = ["sirada", "uretiliyor", "durduruldu", "plan_bekliyor", "hata", "onay_bekliyor"];
const DIFFERENT = "Bu işi beğenmedim, belirgin biçimde farklı yap.";

/** Notun şart listesindeki hâli; denetçiler buna bakar. */
const asWish = (scene: number, text: string) => `Değişiklik isteği: ${scene ? `Sahne ${scene}: ` : ""}${text}`;
/** Notun sonucu: iletilmesi uygulandığı anlamına gelmez, kararı son izlemedeki denetçiler verir. */
export function outcome(v: Video, n: AgentNote): { state: "sirada" | "iletildi" | "uygulandi" | "eksik" | "belirsiz"; why: string } {
  if (!n.used_at) return { state: "sirada", why: "" };
  const r = isWorker(n.agent) ? v.review?.requirements.findLast((x) => x.requirement === asWish(n.scene, n.text)) : undefined;
  return r ? { state: r.ok ? "uygulandi" : r.state === "belirsiz" ? "belirsiz" : "eksik", why: r.ok ? "" : r.note } : { state: "iletildi", why: "" };
}

/** Agent'a not. Üretim sürüyorsa sıradaki taslakta uygulanır; video hazırsa yalnız o agent'la yeni tur başlatır. */
export const noteAgent = (videoId: number, agent: Role, scene: number, text: string, redo = false): string => atomic(() => addNote(videoId, agent, scene, text, redo));
/** `noteAgent` ile aynı iş; süren bir veritabanı işleminin içinden çağrılır. */
export function addNote(videoId: number, agent: Role, scene: number, text: string, redo = false): string {
  const v = video(videoId);
  if (!v) throw new UserError("Video bulunamadı.");
  if (!OPEN.includes(v.status)) throw new UserError("Bu videoda ekip artık çalışmıyor.");
  if (!channel(v.channel_id).team) throw new UserError("Tam ekip kapalı, not verilecek agent yok. Kanal ayarlarından açabilirsiniz.");
  const ready = v.status === "onay_bekliyor", restarted = v.status === "sirada" && Boolean(v.file) && !v.step;
  if (ready && !isWorker(agent)) throw new UserError("Denetçiler ve izleyici yalnız yeni taslak çıkınca izler. Önce işi yapan agent'lardan birine not yazın.");
  const most = v.script?.scenes.length ?? 0;
  if (scene && (!most || !Number.isInteger(scene) || scene < 0 || scene > most)) throw new UserError(most ? `Videoda ${most} sahne var.` : "Sahneler henüz yazılmadı, notu bütün videoya yazın.");
  const said = text || DIFFERENT;
  db().prepare("INSERT INTO agent_notes (video_id, agent, scene, text, at) VALUES (?, ?, ?, ?, ?)").run(videoId, agent, scene, said, now());
  // Denetçiler notun uygulandığına da baksın. Yalnız "beğenmedim" denince bakılacak bir şart yoktur.
  if (isWorker(agent) && text) updateVideo(videoId, { requirements: [...v.requirements, asWish(scene, text)] });
  event(videoId, `${NAMES[agent]} ${redo ? "işi yeniden yaptırdınız" : "not yazdınız"}${scene ? ` (sahne ${scene})` : ""}`, said, ready, ready || restarted);
  if (ready) updateVideo(videoId, { status: "sirada", repaired: 0, attempts: 0, retry_at: null, error: null, hold: null });
  return ready ? "Not iletildi, video bu agent'ın işiyle yeniden üretiliyor." : isWorker(agent) ? "Not iletildi, sıradaki taslakta uygulanacak." : "Not iletildi, sonraki izlemelerde göz önünde tutulacak.";
}

/** Çalışan Claude işini keser; aynı agent hemen, varsa nedeni bilerek baştan başlar. */
export const redoRunning = (id: number, text: string): string => atomic(() => {
  if (!db().prepare("UPDATE agent_runs SET again = 1 WHERE id = ? AND claude = 1 AND agent <> 'siz' AND ended_at IS NULL").run(id).changes) throw new UserError("Bu iş bitti. Yeniden yaptırmak için geçmişteki satırını kullanın.");
  const r = run(id)!;
  if (text) db().prepare("INSERT INTO agent_notes (video_id, agent, scene, text, at, run_id) VALUES (?, ?, 0, ?, ?, ?)").run(r.video_id, r.agent, text, now(), id);
  return "İş kesiliyor, agent baştan başlayacak.";
});

export function stopVideo(id: number): string {
  if (db().prepare("UPDATE videos SET hold = 'durdur' WHERE id = ? AND status = 'uretiliyor'").run(id).changes) { event(id, "Üretimi durdurdunuz"); return "Durduruluyor, biten işler saklanır."; }
  if (!db().prepare("UPDATE videos SET status = 'durduruldu', retry_at = NULL WHERE id = ? AND status = 'sirada'").run(id).changes) throw new UserError("Bu video şu an üretilmiyor.");
  event(id, "Üretimi durdurdunuz");
  log("bilgi", "Üretim durduruldu", id);
  return "Video durduruldu.";
}
export function resumeVideo(id: number): string {
  if (!db().prepare("UPDATE videos SET status = 'sirada', hold = NULL, attempts = 0, retry_at = NULL, error = NULL WHERE id = ? AND status = 'durduruldu'").run(id).changes) throw new UserError("Bu video durdurulmuş değil.");
  event(id, "Üretimi sürdürdünüz");
  log("bilgi", "Üretim sürüyor", id);
  return "Video kaldığı yerden sürecek.";
}
/** Toplantı planının onayı. `summary` ve `tasks` kullanıcının düzelttiği hâlidir. */
export function approvePlan(id: number, summary: string, tasks: Record<Role, string>): string {
  const v = video(id);
  if (v?.status !== "plan_bekliyor" || !v.team?.plan) throw new UserError("Bu video plan onayı beklemiyor.");
  const old = v.team.plan, changed = old.summary !== summary || (Object.keys(tasks) as Role[]).some((r) => tasks[r] !== old.tasks[r]);
  updateVideo(id, { team: { ...v.team, plan: { ...old, summary, tasks }, approved: true }, status: "sirada", attempts: 0, retry_at: null });
  event(id, changed ? "Planı düzeltip onayladınız" : "Planı onayladınız");
  log("bilgi", "Plan onaylandı", id);
  return "Plan onaylandı, üretim sürüyor.";
}
export function repeatMeeting(id: number, text: string): string {
  const v = video(id);
  if (v?.status !== "plan_bekliyor" || !v.team?.plan) throw new UserError("Bu video plan onayı beklemiyor.");
  updateVideo(id, { team: { ...v.team, plan: null, before: { summary: v.team.plan.summary, text } }, status: "sirada", attempts: 0, retry_at: null });
  event(id, "Toplantıyı yinelettiniz", text);
  log("bilgi", "Toplantı yineleniyor", id);
  return "Ekip notunuzla yeniden toplanıyor.";
}
