/** Docker'da panelden önce çalışır. Veritabanı Docker diskinde yoksa Mac klasöründekini, o da yoksa son günlük yedeği alır. */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { BACKUPS, DATA, DB_DIR } from "../core/paths";
import { backups } from "../core/maintenance";

const NAME = "otomasyon.db", target = path.join(DB_DIR, NAME), old = path.join(DATA, NAME);
type Row = Record<string, any>;
const count = (d: DatabaseSync) => Object.fromEntries((d.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as Row[]).map((t) => [t.name, (d.prepare(`SELECT count(*) n FROM "${t.name}"`).get() as Row).n]));

/** Kopya, satır sayıları ve bütünlüğü denetlendikten sonra yerine geçer. */
function take(from: string) {
  const d = new DatabaseSync(from, { timeout: 5000 }), part = `${target}.part`;
  try {
    const beat = d.prepare("SELECT value FROM settings WHERE key = 'isci_nabiz'").get() as Row | undefined;
    if (from === old && Date.now() - new Date(beat?.value ?? 0).getTime() < 20_000) throw new Error("Otomasyon eski Terminal penceresinde hâlâ çalışıyor; önce onu kapatın");
    fs.rmSync(part, { force: true });
    d.prepare("VACUUM INTO ?").run(part);
    const c = new DatabaseSync(part);
    try {
      if ((c.prepare("PRAGMA integrity_check").get() as Row).integrity_check !== "ok" || JSON.stringify(count(c)) !== JSON.stringify(count(d))) throw new Error("Kopya, aslıyla aynı değil");
    } finally { c.close(); }
  } finally { d.close(); }
  fs.renameSync(part, target);
}

if (DB_DIR !== DATA && !fs.existsSync(target)) {
  const last = backups().at(-1);
  if (fs.existsSync(old)) {
    take(old);
    // Aslı silinmez; iki veritabanı karışmasın diye yedeklerin yanına kaldırılır.
    const keep = path.join(BACKUPS, "docker-oncesi");
    fs.mkdirSync(keep, { recursive: true });
    for (const f of [NAME, `${NAME}-wal`, `${NAME}-shm`]) if (fs.existsSync(path.join(DATA, f))) fs.renameSync(path.join(DATA, f), path.join(keep, f));
    console.log("Veritabanı Docker diskine taşındı. Eski hâli data/yedek/docker-oncesi klasöründe.");
  } else if (last) {
    take(path.join(BACKUPS, last));
    console.log(`Veritabanı bulunamadı, ${last} yedeğinden dönüldü.`);
  }
}
