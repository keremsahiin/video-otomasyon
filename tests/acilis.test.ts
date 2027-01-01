/** Panel ve işçi aynı anda açılır; ilk açılış ve sürüm yükseltme ikisini de düşürmemeli. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const OPEN = `const { db } = await import(${JSON.stringify(path.join(ROOT, "src/core/db.ts"))});
  while (Date.now() < Number(process.env.BASLA)) {}
  db();`;

/** Aynı anda açan süreçlerin hata çıktıları. */
const openTogether = (dir: string, count: number) => {
  const at = String(Date.now() + 1500);
  return Promise.all(Array.from({ length: count }, () => new Promise<string>((done) => {
    const p = spawn(process.execPath, ["--import", "tsx", "--input-type=module", "-e", OPEN], {
      cwd: ROOT, env: { ...process.env, OTOMASYON_VERI: dir, OTOMASYON_GIZLI: path.join(dir, ".env"), BASLA: at },
    });
    let err = "";
    p.stderr.on("data", (b) => (err += b));
    p.on("close", (code) => done(code ? err || `çıkış ${code}` : ""));
  })));
};
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "otomasyon-acilis-"));

test("boş veritabanını aynı anda açan süreçler düşmez, tek kanal ve tek konu oluşur", async () => {
  for (let i = 0; i < 3; i++) {
    const dir = temp();
    assert.deepEqual((await openTogether(dir, 4)).filter(Boolean), []);
    const d = new DatabaseSync(path.join(dir, "otomasyon.db"));
    assert.equal(d.prepare("SELECT count(*) n FROM channels").get()!.n, 1);
    assert.equal(d.prepare("SELECT count(*) n FROM topics").get()!.n, 1);
    d.close(); fs.rmSync(dir, { recursive: true });
  }
});

test("1.0.0 verisini aynı anda yükselten süreçler düşmez, videolar ve yedek yerinde kalır", async () => {
  for (let i = 0; i < 3; i++) {
    const dir = temp();
    // 1.0.0 dosyası: bugünkü şemadan konuların eklediği her şey çıkarılır.
    assert.deepEqual((await openTogether(dir, 1)).filter(Boolean), []);
    const file = path.join(dir, "otomasyon.db");
    const old = new DatabaseSync(file);
    old.exec("PRAGMA foreign_keys = OFF; DROP INDEX videos_topic; DROP INDEX videos_series;");
    for (const c of ["topic_id", "series_id", "part", "tags", "requirements", "review", "repaired", "team"]) old.exec(`ALTER TABLE videos DROP COLUMN ${c}`);
    old.exec("ALTER TABLE channels DROP COLUMN team");
    old.exec("DROP TABLE series; DROP TABLE topics;");
    for (let v = 1; v <= 20; v++) old.prepare("INSERT INTO videos (channel_id, title, created_at) VALUES (1, ?, '2026-12-31')").run(`Video ${v}`);
    old.exec("PRAGMA journal_mode = DELETE"); old.close();

    assert.deepEqual((await openTogether(dir, 4)).filter(Boolean), []);
    const d = new DatabaseSync(file);
    assert.equal(d.prepare("SELECT count(*) n FROM videos WHERE topic_id = 1").get()!.n, 20);
    assert.equal(d.prepare("SELECT count(*) n FROM topics").get()!.n, 1);
    assert.equal(d.prepare("SELECT team FROM channels").get()!.team, 1, "tam ekip açık başlar"); assert.equal(d.prepare("SELECT count(*) n FROM videos WHERE team IS NULL").get()!.n, 20);
    assert.equal(d.prepare("PRAGMA integrity_check").get()!.integrity_check, "ok");
    d.close();
    const copy = new DatabaseSync(path.join(dir, "yedek", "surum-1.0.0-oncesi-1.1.0.db"));
    assert.equal(copy.prepare("SELECT count(*) n FROM videos").get()!.n, 20);
    copy.close();
    assert.deepEqual(fs.readdirSync(path.join(dir, "yedek")), ["surum-1.0.0-oncesi-1.1.0.db"]);
    fs.rmSync(dir, { recursive: true });
  }
});
