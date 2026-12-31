/** Paneli ve işçiyi birlikte başlatır; biri kapanırsa diğerini de kapatır. */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import path from "node:path";
import { ROOT } from "../core/paths";

// Kapı yalnız testte değişir; YouTube izni 4300 adresine döner.
const PORT = process.env.OTOMASYON_KAPI ?? "4300", PANEL = `http://127.0.0.1:${PORT}`;
// Çalışırken ikinci kez açılırsa derleme çalışan paneli bozar; onun yerine panele gidilir.
const running = await fetch(PANEL, { signal: AbortSignal.timeout(3000) }).then((r) => r.text()).then((t) => t.includes("Video Otomasyon")).catch(() => false);
if (running) {
  console.log("Otomasyon zaten çalışıyor.");
  if (process.argv.includes("--ac")) spawnSync("open", [PANEL]);
  process.exit(0);
}

const bin = (n: string) => path.join(ROOT, "node_modules/.bin", n);
console.log("Panel hazırlanıyor…");
if (spawnSync(bin("next"), ["build"], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] }).status !== 0) process.exit(1);

const kids: ChildProcess[] = [];
let closing = false;
const stop = (code = 0) => {
  if (closing) return;
  closing = true;
  kids.forEach((k) => k.kill("SIGTERM"));
  // Panel, açık tarayıcı sekmesinin bağlantısı bitsin diye dakikalarca bekleyebilir; süre dolunca kapatılır.
  setTimeout(() => {
    kids.forEach((k) => { if (k.exitCode === null && k.signalCode === null) k.kill("SIGKILL"); });
    process.exit(code);
  }, 1500);
};
const start = (cmd: string, args: string[]) => {
  const k = spawn(cmd, args, { cwd: ROOT, stdio: "inherit" });
  k.on("exit", () => stop(1));
  kids.push(k);
};
start(bin("next"), ["start", "-p", PORT, "-H", "127.0.0.1"]);
start(process.execPath, ["--import", "tsx", path.join(ROOT, "src/worker/index.ts")]);
// Otomasyon açıkken Mac boşta kalınca uyumasın (kapak kapatılırsa yine uyur).
if (process.platform === "darwin") spawn("caffeinate", ["-i", "-w", String(process.pid)], { stdio: "ignore" });
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
process.on("SIGHUP", () => stop());
if (process.argv.includes("--ac")) setTimeout(() => spawn("open", [PANEL]), 2500);
