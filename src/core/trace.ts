import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import path from "node:path";
import { db, now, setStep, video } from "./db";
import { VIDEOS, videoDir } from "./paths";
import { TemporaryError } from "./errors";
import { type Agent, type Message, type Run, type Step, draftNo } from "./types";

/** Üretim kullanıcı yüzünden durdu: hata değildir, yeniden denenmez. `status` videonun geçeceği durumdur. */
export class Halt extends Error { constructor(readonly status: "durduruldu" | "plan_bekliyor") { super("Üretim durduruldu"); } }

interface Ctx { video: number; round: number; stop: AbortController; live: Map<number, AbortController> }
const store = new AsyncLocalStorage<Ctx>();

/** Bir videonun üretimi. İçinde açılan her agent işi bu videonun geçmişine yazılır; panelden gelen durdurma ve yeniden yaptırma istekleri burada duyulur. */
export async function producing<T>(id: number, job: () => Promise<T>): Promise<T> {
  const c: Ctx = { video: id, round: (db().prepare("SELECT count(*) n FROM agent_runs WHERE video_id = ? AND agent = 'siz' AND claude = 1").get(id) as { n: number }).n, stop: new AbortController(), live: new Map() };
  const listen = () => {
    try {
      if ((db().prepare("SELECT hold FROM videos WHERE id = ?").get(id) as { hold: string | null } | undefined)?.hold) c.stop.abort();
      for (const r of db().prepare("SELECT id FROM agent_runs WHERE video_id = ? AND again = 1 AND ended_at IS NULL").all(id) as { id: number }[]) c.live.get(r.id)?.abort();
    } catch { /* Veritabanı meşgulse bir sonraki bakışta duyulur. */ }
  };
  const t = setInterval(listen, 700);
  try { return await store.run(c, job); } catch (e) {
    // Başka bir hata, son bakıştan sonra gelen durdurma isteğini silmesin.
    listen();
    throw c.stop.signal.aborted ? new Halt("durduruldu") : e;
  } finally { clearInterval(t); }
}
export const stopSignal = () => store.getStore()?.stop.signal;
/** Hatayı yakalayıp yoluna devam eden adımlar durdurma isteğini de yutmasın diye her adımın başında sorulur. */
export function checkpoint() { if (stopSignal()?.aborted) throw new Halt("durduruldu"); }
/** Birlikte yürüyen işler. Biri bozulsa da ötekiler bitmeden dönmez: arkada kalan iş, yeniden deneme başlayınca aynı dosyaya yazardı. */
export async function together<T extends readonly unknown[] | []>(jobs: T): Promise<{ -readonly [P in keyof T]: Awaited<T[P]> }> {
  const all = await Promise.allSettled(jobs), bad = all.flatMap((x) => (x.status === "rejected" ? [x.reason] : []));
  if (bad.length) throw bad.find((e) => e instanceof Halt) ?? bad.find((e) => e instanceof TemporaryError) ?? bad[0];
  return all.map((x) => (x as PromiseFulfilledResult<unknown>).value) as { -readonly [P in keyof T]: Awaited<T[P]> };
}
export function step(id: number, s: Step) { checkpoint(); setStep(id, s); }

export interface Work {
  /** Durdurulunca veya yeniden yaptırılınca kesilir. */
  signal?: AbortSignal;
  /** Sırası geldi, çalışmaya başladı. */
  start(): void;
  /** O an neyle uğraştığı; panelde canlı görünür. */
  act(text: string): void;
  /** Agent'a giden ve ondan gelen tam metin. */
  keep(detail: Detail): void;
  /** Kullanıcı bu işi kesip yeniden yaptırdıysa nedeni. */
  again: string;
}
export interface Detail { system?: string; prompt?: string; output?: string; steps?: string[] }
const SILENT: Work = { start() {}, act() {}, keep() {}, again: "" };
export const detailFile = (video: number, run: number) => path.join(VIDEOS, String(video), `ekip-${run}.json`);
const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

const draftOf = (id: number) => { const v = video(id); return v?.team ? draftNo(v.team) : (v?.repaired ?? 0) + 1; };

export type Said = Pick<Message, "by_agent" | "kind" | "text"> & Partial<Pick<Message, "to_agent" | "reply_to" | "changes">>;
/** Ekip sohbetine yazar. Dönen numara, yanıtın hangi söze verildiğini göstermek içindir. */
export function post(videoId: number, m: Said, round = (db().prepare("SELECT count(*) n FROM agent_runs WHERE video_id = ? AND agent = 'siz' AND claude = 1").get(videoId) as { n: number }).n): number {
  return Number(db().prepare("INSERT INTO agent_messages (video_id, round, draft, by_agent, to_agent, kind, text, reply_to, changes, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(videoId, round, draftOf(videoId), m.by_agent, m.to_agent ?? "", m.kind, m.by_agent === "siz" ? m.text.trim() : short(m.text.trim(), 2000), m.reply_to ?? null, JSON.stringify(m.changes ?? []), now()).lastInsertRowid);
}
/** Üretimdeki bir agent'ın sözü. Boş söz yazılmaz. */
export function say(by: Agent, to: Agent | "", kind: Message["kind"], text: string, reply: number | null = null): number | null {
  const c = store.getStore();
  return c && text.trim() ? post(c.video, { by_agent: by, to_agent: to, kind, text, reply_to: reply }, c.round) : null;
}

export interface Job<T> { agent: Agent; task: string; /** Sonucun panelde okunacak hâli */ tell?: (r: T) => string; /** Claude oturumu: çalışırken kesilip yeniden yaptırılabilir ve sıra bekleyebilir. */ claude?: boolean; /** Claude değil ama sıra bekler. */ wait?: boolean }
/** Agent'ın tek bir işi. Üretim dışında çağrılırsa (ör. paneldeki deneme düğmesi) kayıt tutulmaz. */
export async function work<T>(o: Job<T>, job: (w: Work) => Promise<T>): Promise<T> {
  const c = store.getStore();
  if (!c) return job(SILENT);
  for (let again = ""; ; ) {
    checkpoint();
    const own = new AbortController(), queued = o.claude || o.wait;
    const id = Number(db().prepare("INSERT INTO agent_runs (video_id, round, draft, agent, task, status, claude, at, started_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(c.video, c.round, draftOf(c.video), o.agent, o.task, queued ? "sirada" : "calisiyor", o.claude ? 1 : 0, now(), queued ? null : now()).lastInsertRowid);
    const end = (status: Run["status"], result: string) => db().prepare("UPDATE agent_runs SET status = ?, result = ?, activity = '', ended_at = ? WHERE id = ?").run(status, short(result, 6000), now(), id);
    let said = "";
    c.live.set(id, own);
    try {
      const r = await job({
        signal: AbortSignal.any([c.stop.signal, own.signal]), again,
        start: () => { db().prepare("UPDATE agent_runs SET status = 'calisiyor', started_at = ? WHERE id = ?").run(now(), id); },
        act: (text) => { if (text !== said) db().prepare("UPDATE agent_runs SET activity = ? WHERE id = ?").run(said = short(text, 200), id); },
        keep: (d) => fs.writeFileSync(path.join(videoDir(c.video), path.basename(detailFile(c.video, id))), JSON.stringify(d)),
      });
      checkpoint();
      // Kesme isteği iş bittikten sonra geldiyse notu kaybolmaz, sıradaki taslakta uygulanır.
      db().prepare("UPDATE agent_notes SET run_id = NULL WHERE run_id = ?").run(id);
      end("bitti", o.tell?.(r) ?? "");
      return r;
    } catch (e) {
      if (c.stop.signal.aborted) { end("durduruldu", "Üretimi durdurdunuz"); throw new Halt("durduruldu"); }
      if (!own.signal.aborted) { end("hata", (e as Error).message); throw e; }
      again = (db().prepare("SELECT text FROM agent_notes WHERE run_id = ? ORDER BY id DESC LIMIT 1").get(id) as { text: string } | undefined)?.text ?? "Önceki sonucu beğenmedi, belirgin biçimde farklı yapmanı istiyor.";
      db().prepare("UPDATE agent_notes SET used_at = ? WHERE run_id = ?").run(now(), id);
      end("durduruldu", "Yeniden yaptırdınız");
    } finally { c.live.delete(id); }
  }
}
