import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { chromium } from "playwright-core";

export const ROOT = process.cwd();
const bin = (n: string) => path.join(ROOT, "node_modules/.bin", n);

/** Gerçek panel, işçi, ses ve kurgu; ayrı veri klasörü, ayrı anahtar dosyası, taklit dış servisler. */
export async function setup(name: string, o: { team?: boolean } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `otomasyon-${name}-`));
  const data = path.join(dir, "data");
  fs.mkdirSync(data);
  fs.symlinkSync(path.join(ROOT, "data/models"), path.join(data, "models"));
  fs.writeFileSync(path.join(dir, "osa.sh"), `#!/bin/sh\nprintf '%s|%s\\n' "$7" "$8" >> "${dir}/bildirim.txt"\n`, { mode: 0o755 });
  // Codex varsayılan olarak bağlıdır; giriş ekranı kendi testinde sınanır.
  fs.mkdirSync(path.join(dir, "codex")); fs.writeFileSync(path.join(dir, "codex/auth.json"), "{}");
  const env = {
    ...process.env, OTOMASYON_KOK: ROOT, OTOMASYON_VERI: data, OTOMASYON_GIZLI: path.join(dir, ".env"), OTOMASYON_DIST: ".next-test",
    E2E_DIR: dir, CODEX_HOME: path.join(dir, "codex"), OTOMASYON_CODEX: path.join(ROOT, "tests/e2e/codex.mjs"), ANTHROPIC_API_KEY: "sk-kullanilmamali",
  };
  // Panel önceden derlenir (`pnpm e2e`); test dosyaları aynı anda, ayrı kapılarda koşar.
  const PORT = await new Promise<number>((r) => { const s = http.createServer().listen(0, "127.0.0.1", () => { const p = (s.address() as any).port; s.close(() => r(p)); }); });
  const BASE = `http://127.0.0.1:${PORT}`;
  const log = fs.openSync(path.join(dir, "cikti.txt"), "a");
  const up = async () => { for (let i = 0; i < 60; i++) { if (await fetch(BASE).then((r) => r.ok, () => false)) return; await new Promise((r) => setTimeout(r, 250)); } throw new Error("Panel açılmadı"); };
  let panel: ChildProcess, worker: ChildProcess | null = null;
  const startPanel = async () => { panel = spawn(bin("next"), ["start", "-p", String(PORT), "-H", "127.0.0.1"], { cwd: ROOT, env: { ...env, NODE_OPTIONS: `--import "${path.join(ROOT, "tests/e2e/mock.mjs")}"` }, stdio: ["ignore", log, log] }); await up(); };
  const stop = (p: ChildProcess | null, sig: NodeJS.Signals = "SIGTERM") => new Promise<void>((r) => { if (!p || p.exitCode !== null || p.signalCode) return r(); p.once("exit", () => r()); p.kill(sig); setTimeout(() => p.kill("SIGKILL"), 1500).unref(); });
  const startWorker = () => { worker = spawn(process.execPath, ["--import", "tsx", "--import", path.join(ROOT, "tests/e2e/mock.mjs"), path.join(ROOT, "src/worker/index.ts")], { cwd: ROOT, env, stdio: ["ignore", log, log] }); return worker; };
  await startPanel();
  // Bildirimleri gerçek Mac yardımcısı panelden alır; yalnız Mac komutları taklittir.
  fs.copyFileSync(path.join(ROOT, "mac/yardimci.sh"), path.join(dir, "yardimci.sh"));
  const tool = (name: string, rest: string) => { const f = path.join(dir, `${name}.sh`); fs.writeFileSync(f, `#!/bin/sh\necho "$*" >> "${dir}/${name}.txt"\n${rest}\n`, { mode: 0o755 }); return f; };
  const helper = spawn("/bin/zsh", ["-f", path.join(dir, "yardimci.sh")], { stdio: "ignore", env: { ...process.env, OTOMASYON_PANEL: BASE, OTOMASYON_ARA: "1", OTOMASYON_OSASCRIPT: path.join(dir, "osa.sh"), OTOMASYON_CAFFEINATE: tool("uyanik", "exec sleep 600"), OTOMASYON_OPEN: tool("ac", "") } });
  const db = new DatabaseSync(path.join(data, "otomasyon.db"));
  db.exec("PRAGMA busy_timeout = 5000");
  // Tam ekip kendi testinde (ekip) sınanır; ötekiler kısa yolu sınar.
  if (!o.team) db.exec("UPDATE channels SET team = 0");
  // Metin servisi yerine geçen yerel sunucu: panelin "Dene" düğmesi ve işçi buna gerçekten bağlanır.
  let serviceUp = true;
  const service = http.createServer((q, s) => {
    let body = "";
    q.on("data", (c) => (body += c)).on("end", () => {
      const send = (o: unknown, code = 200) => s.writeHead(code, { "content-type": "application/json" }).end(JSON.stringify(o));
      if (!serviceUp) return send({ error: "kapalı" }, 503);
      if (q.url!.endsWith("/models")) return send({ data: [] });
      const props = Object.keys(JSON.parse(body).response_format.json_schema.schema.properties);
      fs.appendFileSync(path.join(dir, "servis.jsonl"), JSON.stringify({ props, auth: q.headers.authorization, body: body.slice(0, 6000) }) + "\n");
      if (props.includes("tamam")) return send({ choices: [{ message: { content: '{"tamam":true}' } }] });
      const sc = (narration: string) => ({ narration, visual: "vurgu", headline: "Servis yazdı", number_value: null, number_prefix: "", number_suffix: "", items: [], search_query: "", image_prompt: "", shots: [{ search: `servis ${narration.slice(0, 9)}`, show: "a desk" }] });
      send({ choices: [{ message: { content: JSON.stringify({ title: "Servisin başlığı", hook: "Servis", scenes: [sc("Bu metni başka bir servis yazdı ve ses bunu okudu."), sc("Araştırma notları ise yine aynı yerden geldi."), sc("Sonunda her şey düzgün biçimde bir araya geldi.")], description: "d", hashtags: ["a"], x_text: "x", sources: [{ claim: "a", url: "https://kaynak.example/a" }] }) } }] });
    });
  });
  await new Promise<void>((r) => service.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, permissions: ["clipboard-read", "clipboard-write"], acceptDownloads: true, locale: "tr-TR" });
  // tsx, sayfaya gönderilen işlevlere bu yardımcıyı ekler; tarayıcıda yoktur.
  await context.addInitScript("globalThis.__name = (f) => f");
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(`${page.url()}: ${m.text()} ${m.location().url}`); });
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e}`));
  const one = <T = any>(sql: string, ...a: any[]) => db.prepare(sql).get(...a) as T;
  const until = async <T>(what: string, fn: () => T | Promise<T>, seconds = 180): Promise<NonNullable<T>> => {
    const end = Date.now() + seconds * 1000;
    for (;;) { const v = await fn(); if (v) return v as NonNullable<T>; if (Date.now() > end) throw new Error(`Zaman aşımı: ${what}\n${fs.readFileSync(path.join(dir, "cikti.txt"), "utf8").slice(-1500)}`); await new Promise((r) => setTimeout(r, 300)); }
  };
  return {
    BASE, dir, data, db, one, page, context, errors, until, startWorker, startPanel, stop, env,
    serviceUrl: `http://127.0.0.1:${(service.address() as any).port}/v1`, serviceState: (on: boolean) => { serviceUp = on; },
    stopPanel: () => stop(panel), workerPid: () => worker?.pid, stopWorker: (sig?: NodeJS.Signals) => stop(worker, sig),
    lines: (f: string) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), "utf8").trim().split("\n").filter(Boolean) : []),
    toast: (text: string | RegExp) => page.locator(".toast", { hasText: text }).waitFor(),
    alert: (text: string | RegExp) => page.locator(".error", { hasText: text }).first().waitFor(),
    async close() { await browser.close(); await stop(helper); await stop(worker); await stop(panel); service.close(); db.close(); if (!process.env.E2E_SAKLA) fs.rmSync(dir, { recursive: true }); },
  };
}
