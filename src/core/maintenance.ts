import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { db, localDay, log, setting } from "./db";
import { BACKUPS, ROOT, VIDEOS } from "./paths";

const KEEP_DAYS = 14;
const CLEAN_AFTER_DAYS = 30;

export const backups = () => fs.readdirSync(BACKUPS).filter((f) => /^otomasyon-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort();

/** Çalışan veritabanının tutarlı kopyası. Anahtarlar .env dosyasında durduğu için yedeğe girmez. */
export function backup(force = false): string | null {
  const file = path.join(BACKUPS, `otomasyon-${localDay()}.db`);
  if (fs.existsSync(file) && !force) return null;
  const tmp = `${file}.part`;
  fs.rmSync(tmp, { force: true });
  db().prepare("VACUUM INTO ?").run(tmp);
  fs.renameSync(tmp, file);
  for (const old of backups().slice(0, -KEEP_DAYS)) fs.rmSync(path.join(BACKUPS, old));
  return file;
}

/** Yayınlanan ve reddedilen eski videoların ara sesini ve görselini siler; biten video ve kapağı kalır. */
export function cleanOldFiles(): number {
  if (setting("temizlik") === "0") return 0;
  const limit = new Date(Date.now() - CLEAN_AFTER_DAYS * 86400_000).toISOString();
  const rows = db().prepare("SELECT id FROM videos WHERE status IN ('yayinda', 'reddedildi') AND coalesce(scheduled_at, created_at) < ?").all(limit) as { id: number }[];
  let freed = 0;
  for (const { id } of rows) {
    const dir = path.join(VIDEOS, String(id));
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!/^(ses|gorsel|ilk)-/.test(f)) continue;
      freed += fs.statSync(path.join(dir, f)).size;
      fs.rmSync(path.join(dir, f));
    }
  }
  if (freed) log("bilgi", `Eski ara dosyalar silindi, ${(freed / 1e6).toFixed(0)} MB yer açıldı`);
  return freed;
}

/** Otomasyon çökerse kurgu tarayıcısı arkada açık kalıp bellek tutar. Sahibi ölmüş olanlar (üst süreç 1) kapatılır. */
export function closeOrphanBrowsers(): number {
  const mark = path.join(ROOT, "node_modules/.remotion/");
  let closed = 0;
  for (const line of execFileSync("ps", ["-axo", "pid=,ppid=,command="], { encoding: "utf8", maxBuffer: 32e6 }).split("\n")) {
    const m = line.match(/^\s*(\d+)\s+1\s+(.*)$/);
    if (m?.[2].startsWith(mark)) try { process.kill(Number(m[1]), "SIGKILL"); closed++; } catch {}
  }
  return closed;
}

const PLIST = () => path.join(process.env.OTOMASYON_LAUNCHAGENTS ?? path.join(os.homedir(), "Library/LaunchAgents"), "local.video-otomasyon.plist");
export const autostartOn = () => fs.existsSync(PLIST());
/** Oturum açılınca Baslat.command'ı Terminal'de açar. Böylece masaüstü klasörüne erişim izni Terminal'inkiyle aynı kalır. */
export function setAutostart(on: boolean) {
  if (!on) { fs.rmSync(PLIST(), { force: true }); return; }
  const xml = (s: string) => s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);
  fs.mkdirSync(path.dirname(PLIST()), { recursive: true });
  fs.writeFileSync(PLIST(), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>local.video-otomasyon</string>
  <key>ProgramArguments</key><array><string>/usr/bin/open</string><string>-g</string><string>${xml(path.join(ROOT, "Baslat.command"))}</string></array>
  <key>RunAtLoad</key><true/>
</dict></plist>
`);
}
