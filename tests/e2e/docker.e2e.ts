import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";

// Gerçek imaj ve compose dosyası; ayrı proje adı, kapı, veri klasörü ve taklit dış servisler. Çalıştırma: pnpm docker-testi
const ROOT = process.cwd(), dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "otomasyon-docker-")), data = path.join(dir, "data"), P = `video-otomasyon-test-${process.pid}`;
const PORT = await new Promise<number>((r) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = (s.address() as net.AddressInfo).port; s.close(() => r(p)); }); });
const BASE = `http://127.0.0.1:${PORT}`, IMAGE = process.env.OTOMASYON_IMAJ ?? "video-otomasyon-test";
const env: NodeJS.ProcessEnv = { ...process.env, OTOMASYON_IMAJ: IMAGE, OTOMASYON_KLASOR: data, OTOMASYON_KAPI: String(PORT), CODEX_HOME: path.join(dir, "codex"), TZ: "Asia/Tokyo" };
const sh = (cmd: string, args: string[]) => { const r = spawnSync(cmd, args, { cwd: ROOT, env, encoding: "utf8", maxBuffer: 1e8 }); return { ok: r.status === 0, out: `${r.stdout}${r.stderr}`.trim() }; };
const dc = (...a: string[]) => sh("docker", ["compose", "-p", P, "-f", "compose.yaml", "-f", path.join(dir, "test.yaml"), ...a]);
const must = (r: { ok: boolean; out: string }) => { assert.ok(r.ok, r.out); return r.out; };
const sql = (q: string) => JSON.parse(must(dc("exec", "-T", "panel", "node", "-e", `const { DatabaseSync } = require("node:sqlite"); console.log(JSON.stringify(new DatabaseSync("/db/otomasyon.db", { readOnly: true, timeout: 5000 }).prepare(process.argv[1]).all()))`, q))) as any[];
const until = async (what: string, f: () => any, seconds: number) => { for (const end = Date.now() + seconds * 1000; ;) { const v = await f(); if (v) return v; assert.ok(Date.now() < end, `Zaman aşımı: ${what}\n${dc("logs", "--tail", "30").out}`); await new Promise((r) => setTimeout(r, 1000)); } };

fs.mkdirSync(path.join(dir, "codex"), { recursive: true }); fs.writeFileSync(path.join(dir, "codex/auth.json"), "{}");
fs.mkdirSync(path.join(data, "gizli"), { recursive: true }); fs.writeFileSync(path.join(data, "gizli/.env"), "PEXELS_API_KEY=pexels-test\n");
fs.writeFileSync(path.join(dir, "test.yaml"), `services:\n${["panel", "isci"].map((s) => `  ${s}:\n    restart: unless-stopped\n    environment: { NODE_OPTIONS: "--import /app/tests/e2e/mock.mjs", E2E_DIR: /e2e, OTOMASYON_CODEX: /app/tests/e2e/codex.mjs }\n    volumes: ["${ROOT}/tests:/app/tests:ro", "${dir}:/e2e", "${fs.realpathSync(path.join(ROOT, "data/models"))}:/veri/models"]\n`).join("")}`);
test.after(() => { dc("down", "-v", "--remove-orphans"); fs.rmSync(dir, { recursive: true, force: true }); });

test("1. imajda anahtar, veri, belge ve test yoktur", () => {
  const found = must(sh("docker", ["run", "--rm", IMAGE, "sh", "-c", "find / -xdev \\( -name '.env*' -o -name auth.json -o -name 'otomasyon.db*' -o -name '.git' \\) -not -path '/proc/*' -not -path '*/node_modules/*'; find /app/data -type f; ls -d /app/docs /app/tests /app/CLAUDE.md 2>/dev/null; true"]));
  assert.equal(found, "");
});
test("2. Mac klasöründeki veritabanı Docker diskine eksiksiz taşınır, iki servis sağlıklı açılır", () => {
  const seed = `const D = await import(${JSON.stringify(path.join(ROOT, "src/core/db.ts"))}); D.db().exec("UPDATE channels SET team = 0, min_seconds = 10, max_seconds = 20, styles = '[\\"grafik\\",\\"stok\\"]'"); D.createVideo(1, "Docker ahtapotu"); D.db().close();`;
  const r = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", seed], { cwd: ROOT, encoding: "utf8", env: { ...process.env, OTOMASYON_KOK: dir, OTOMASYON_VERI: data } }); assert.equal(r.status, 0, r.stderr);
  const t = Date.now(); must(dc("up", "-d", "--wait", "--no-build")); assert.ok(Date.now() - t < 60_000);
  assert.ok(!fs.existsSync(path.join(data, "otomasyon.db"))); assert.ok(fs.existsSync(path.join(data, "yedek/docker-oncesi/otomasyon.db")));
  assert.deepEqual(sql("SELECT id, topic FROM videos"), [{ id: 1, topic: "Docker ahtapotu" }]); assert.match(must(dc("exec", "-T", "isci", "date", "+%Z")), /JST/);
});
test("3. panel yalnız bu bilgisayardan açılır, anahtarı okur", async () => {
  assert.equal((await fetch(`${BASE}/ekip`)).status, 200); assert.match(must(dc("port", "panel", "4300")), /^127\.0\.0\.1:/); assert.equal(dc("port", "isci", "4300").out.includes("127.0.0.1"), false);
  for (const a of Object.values(os.networkInterfaces()).flat().filter((i) => i!.family === "IPv4" && !i!.internal)) await assert.rejects(fetch(`http://${a!.address}:${PORT}`, { signal: AbortSignal.timeout(2000) }));
  assert.match(await (await fetch(`${BASE}/baglantilar`)).text(), /Pexels/);
});
test("4. işçi üretim ortasında ölürse kendiliğinden açılır, video kaldığı yerden biter", { timeout: 400_000 }, async () => {
  await until("ses", () => sql("SELECT 1 FROM agent_runs WHERE agent = 'ses' AND status = 'bitti'").length, 200);
  dc("exec", "-T", "isci", "sh", "-c", "pkill -9 -f worker/index"); await until("yeniden açıldı", () => dc("ps", "isci").out.includes("(healthy)") && Number(must(sh("docker", ["inspect", "-f", "{{.RestartCount}}", `${P}-isci-1`]))) > 0, 60);
  await until("video", () => { const [v] = sql("SELECT status, error FROM videos WHERE id = 1"); assert.notEqual(v.status, "hata", v.error); return v.status === "onay_bekliyor"; }, 300);
  const film = path.join(data, "videolar/1", sql("SELECT file FROM videos")[0].file.split("/").pop()); assert.ok(fs.statSync(film).size > 50_000);
  assert.match(spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height", "-of", "csv=p=0", film], { encoding: "utf8" }).stdout, /video,1080,1920[^]*audio|audio[^]*video,1080,1920/);
  assert.equal(sql("SELECT 1 FROM agent_runs WHERE ended_at IS NULL").length, 0, "yarım kalan iş çalışıyor görünmez");
  const r = await fetch(`${BASE}/api/dosya/1/video`, { headers: { range: "bytes=0-99" } }); assert.equal(r.status, 206);
});
test("5. Mac yardımcısı Docker'daki panele ulaşır, bildirimi gösterir", async () => {
  fs.copyFileSync(path.join(ROOT, "mac/yardimci.sh"), path.join(dir, "yardimci.sh")); fs.writeFileSync(path.join(dir, "osa.sh"), `#!/bin/sh\nprintf '%s|%s\\n' "$7" "$8" >> "${dir}/bildirim.txt"\n`, { mode: 0o755 });
  const h = spawn("/bin/zsh", ["-f", path.join(dir, "yardimci.sh")], { stdio: "ignore", env: { ...process.env, OTOMASYON_PANEL: BASE, OTOMASYON_ARA: "1", OTOMASYON_OSASCRIPT: path.join(dir, "osa.sh"), OTOMASYON_CAFFEINATE: "/usr/bin/true", OTOMASYON_OPEN: "/usr/bin/true" } });
  try { await until("bildirim", () => fs.existsSync(path.join(dir, "bildirim.txt")), 15); await until("panel yardımcıyı görür", async () => (await (await fetch(`${BASE}/sistem`)).text()).includes("Mac yardımcısı çalışıyor."), 10); } finally { h.kill(); }
});
test("6. durdurulup açılınca veriler durur; Docker diski silinirse son yedekten dönülür", () => {
  must(dc("stop")); must(dc("up", "-d", "--wait", "--no-build")); assert.equal(sql("SELECT count(*) n FROM videos")[0].n, 1);
  const saved = fs.readdirSync(path.join(data, "yedek")).filter((f) => f.endsWith(".db")); assert.ok(saved.length, "günlük yedek Mac klasöründe");
  must(dc("down", "-v")); must(dc("up", "-d", "--wait", "--no-build")); assert.equal(sql("SELECT count(*) n FROM videos")[0].n, 1); assert.match(dc("logs", "panel").out, /yedeğinden dönüldü/);
});
