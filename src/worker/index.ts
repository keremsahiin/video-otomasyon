import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { channels, claimNextVideo, createVideo, db, localDay, log, setSetting, topics, updateVideo, video } from "../core/db";
import { backup, cleanOldFiles, closeOrphanBrowsers } from "../core/maintenance";
import { notify } from "../core/notify";
import { DB_DIR } from "../core/paths";
import { TemporaryError } from "../core/errors";
import { Halt, producing } from "../core/trace";
import { chatNext, learnNext } from "../pipeline/chat";
import { planNext } from "../pipeline/plan";
import { produce } from "../pipeline/produce";
import { publishDue, recoverPosts, refreshStats } from "../publish/run";

/** Birlikte üretilen video sayısı. */
export const AT_ONCE = 2;

const PID = path.join(DB_DIR, "isci.pid");
function singleInstance() {
  try {
    fs.writeFileSync(PID, String(process.pid), { flag: "wx" });
  } catch {
    const old = Number(fs.readFileSync(PID, "utf8"));
    // Numara, bilgisayar yeniden açılınca başka bir programa geçmiş olabilir; gerçekten işçi mi diye bakılır.
    let command = "";
    try { command = execFileSync("ps", ["-p", String(old), "-o", "command="], { encoding: "utf8" }); } catch {}
    // Konteyner her açılışta aynı numarayı verir; kalan numara bu sürecin kendisininki olabilir.
    if (old === process.pid || !command.includes(path.join("worker", "index"))) { fs.writeFileSync(PID, String(process.pid)); return; }
    console.error(`İşçi zaten çalışıyor (${old}).`);
    process.exit(1);
  }
}

/** Günlük sayıyı doldurur. Onay kuyruğu şişerse boşuna üretmemek için bekler. */
export function planDay() {
  for (const ch of channels()) {
    if (!ch.production_on) continue;
    const rows = db().prepare("SELECT status, created_at FROM videos WHERE channel_id = ?").all(ch.id) as { status: string; created_at: string }[];
    const today = rows.filter((r) => localDay(new Date(r.created_at)) === localDay()).length;
    const waiting = rows.filter((r) => ["sirada", "uretiliyor", "plan_bekliyor", "durduruldu", "onay_bekliyor"].includes(r.status)).length;
    const add = Math.min(ch.daily_count - today, ch.daily_count * 2 - waiting);
    if (add <= 0) continue;
    const open = topics(ch.id).filter((t) => t.daily);
    if (!open.length) continue;
    // Sıra günler arasında da sürsün diye en uzun süredir video almayan konudan başlanır.
    const last = db().prepare("SELECT coalesce(max(id), 0) n FROM videos WHERE topic_id = ?");
    const order = open.map((t) => ({ id: t.id, n: (last.get(t.id) as { n: number }).n })).sort((a, b) => a.n - b.n || a.id - b.id);
    for (let i = 0; i < add; i++) createVideo(order[i % order.length].id);
    log("bilgi", `${ch.name}: bugün için ${add} video sıraya alındı`);
  }
}

export async function produceNext(): Promise<boolean> {
  const v = claimNextVideo();
  if (!v) return false;
  try {
    await producing(v.id, () => produce(v.id));
    updateVideo(v.id, { attempts: 0, retry_at: null, hold: null });
  } catch (e) {
    const msg = (e as Error).message;
    if (e instanceof Halt) {
      updateVideo(v.id, { status: e.status, attempts: v.attempts - 1, hold: null });
      log("bilgi", e.status === "durduruldu" ? "Üretim durduruldu" : "Ekip planı hazır, onayınızı bekliyor", v.id);
      if (e.status === "plan_bekliyor") await notify("Ekip planı onayını bekliyor", video(v.id)?.topic ?? "");
    } else if (e instanceof TemporaryError) {
      const later = new Date(Date.now() + 30 * 60_000).toISOString();
      updateVideo(v.id, { status: "sirada", attempts: v.attempts - 1, error: msg, retry_at: later });
      // Aynı kanalın sıradaki videoları da aynı engele takılır; tek tek denenip bildirim yağdırmasın.
      db().prepare("UPDATE videos SET retry_at = ? WHERE status = 'sirada' AND channel_id = ? AND (retry_at IS NULL OR retry_at < ?)").run(later, v.channel_id, later);
      log("uyari", `${msg}. 30 dakika sonra yeniden denenecek.`, v.id);
      await notify("Üretim beklemede", msg);
    } else if (v.attempts < 3) {
      updateVideo(v.id, { status: "sirada", error: msg, retry_at: new Date(Date.now() + v.attempts * 2 * 60_000).toISOString() });
      log("uyari", `Üretim yarıda kaldı, kaldığı yerden denenecek: ${msg}`, v.id);
    } else {
      updateVideo(v.id, { status: "hata", error: msg });
      log("hata", `Üretilemedi: ${msg}`, v.id);
      await notify("Video üretilemedi", video(v.id)?.topic || msg);
    }
  }
  return true;
}

function every(seconds: number, name: string, job: () => unknown) {
  const tick = async () => {
    try { await job(); } catch (e) {
      const text = `${name}: ${(e as Error).message}`;
      try { log("hata", text); } catch { console.error(text); }
    }
    setTimeout(tick, seconds * 1000);
  };
  void tick();
}

function main() {
  singleInstance();
  const stop = () => { try { if (fs.readFileSync(PID, "utf8") === String(process.pid)) fs.rmSync(PID); } catch {} process.exit(0); };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  db().prepare("UPDATE videos SET status = iif(hold IS NULL, 'sirada', 'durduruldu'), hold = NULL WHERE status = 'uretiliyor'").run();
  db().prepare("UPDATE agent_runs SET status = 'kesildi', activity = '', result = 'Otomasyon kapandı', ended_at = ? WHERE ended_at IS NULL").run(new Date().toISOString());
  recoverPosts();
  try { closeOrphanBrowsers(); } catch (e) { console.error(e); }
  log("bilgi", "Otomasyon başladı");
  every(5, "Çalışma işareti", () => setSetting("isci_nabiz", new Date().toISOString()));
  every(30, "Günlük plan", planDay);
  every(3, "İstek planı", planNext);
  // Claude'un yanıtı beklenirken ikinci video ilerler; seslendirme ve kurgu kendi aralarında sıraya girer.
  for (let n = 0; n < AT_ONCE; n++) every(4, "Üretim", produceNext);
  every(2, "Sohbet", chatNext);
  every(20, "Deneyim", learnNext);
  every(20, "Paylaşım", publishDue);
  every(300, "İstatistik", refreshStats);
  every(3600, "Yedek", () => backup());
  every(6 * 3600, "Temizlik", cleanOldFiles);
}
if (process.argv[1]?.includes(path.join("worker", "index"))) main();
