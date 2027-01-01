import { spawn } from "node:child_process";
import { stopSignal } from "./trace";

export function run(cmd: string, args: string[], opts: { input?: string; env?: Record<string, string>; timeoutMs?: number } = {}) {
  return new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
    const p = spawn(cmd, args, { env: { ...process.env, ...opts.env }, signal: stopSignal(), killSignal: "SIGKILL" });
    let stdout = "", stderr = "";
    const timer = setTimeout(() => p.kill("SIGKILL"), opts.timeoutMs ?? 10 * 60_000);
    p.stdout.on("data", (d) => (stdout += d));
    p.stderr.on("data", (d) => (stderr += d));
    p.on("error", (e) => { clearTimeout(timer); reject(e); });
    p.on("close", (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${cmd} başarısız (${signal ?? code}): ${stderr.trim().slice(-600)}`));
    });
    p.stdin.on("error", () => {});
    p.stdin.end(opts.input ?? "");
  });
}
