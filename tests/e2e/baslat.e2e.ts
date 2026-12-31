import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";

const ROOT = process.cwd(), PANEL = "http://127.0.0.1:4300";
const busy = await fetch(PANEL).then(() => true, () => false);

test("başlatıcı paneli ve işçiyi açar, ikinci kez açılmaz, kapanınca ikisini de kapatır", { skip: busy && "Otomasyon açık; önce kapatın", timeout: 120_000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "otomasyon-baslat-"));
  // Bilgisayar yeniden açıldığında kalmış numara başka bir programa ait olabilir: işçi yine de açılmalı.
  fs.mkdirSync(path.join(dir, "data"));
  fs.writeFileSync(path.join(dir, "data", "isci.pid"), String(process.pid));
  const env = { ...process.env, OTOMASYON_KOK: ROOT, OTOMASYON_VERI: path.join(dir, "data"), OTOMASYON_GIZLI: path.join(dir, ".env"), OTOMASYON_DIST: ".next-baslat" };
  const args = ["--import", "tsx", path.join(ROOT, "src/cli/start.ts")];
  let out = "";
  const p = spawn(process.execPath, args, { cwd: ROOT, env });
  p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d));
  try {
    const end = Date.now() + 90_000;
    let html = "";
    while (!html.includes("Otomasyon çalışıyor")) { assert.ok(Date.now() < end, `açılmadı\n${out}`); await new Promise((r) => setTimeout(r, 500)); html = await fetch(PANEL).then((r) => r.text(), () => ""); }
    const again = spawnSync(process.execPath, args, { cwd: ROOT, env, encoding: "utf8" });
    assert.equal(again.status, 0); assert.match(again.stdout, /zaten çalışıyor/);
    const worker = Number(fs.readFileSync(path.join(dir, "data", "isci.pid"), "utf8"));
    assert.notEqual(worker, process.pid);
    const panel = Number(spawnSync("lsof", ["-ti", "tcp:4300", "-sTCP:LISTEN"], { encoding: "utf8" }).stdout.trim());
    // Açık kalan tarayıcı sekmesi gibi: bağlantı sürerken de panel kapanmalı.
    const tab = net.connect(4300, "127.0.0.1", () => tab.write("GET / HTTP/1.1\r\nHost: 127.0.0.1:4300\r\nConnection: keep-alive\r\n\r\n")); tab.on("error", () => {}); tab.resume();
    await new Promise((r) => setTimeout(r, 500));
    const done = new Promise((r) => p.once("exit", r));
    p.kill("SIGTERM"); await done;
    await new Promise((r) => setTimeout(r, 500));
    assert.throws(() => process.kill(worker, 0), "işçi kapanmalı");
    assert.throws(() => process.kill(panel, 0), "panel süreci kapanmalı");
    tab.destroy();
    assert.equal(await fetch(PANEL).then(() => true, () => false), false, "panel kapanmalı");
    assert.equal((new DatabaseSync(path.join(dir, "data", "otomasyon.db")).prepare("SELECT count(*) n FROM videos").get() as any).n, 0, "kapalı kanal kendiliğinden üretmez");
  } finally { p.kill("SIGTERM"); fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(path.join(ROOT, ".next-baslat"), { recursive: true, force: true }); }
});
