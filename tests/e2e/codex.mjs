#!/usr/bin/env node
// Taklit Codex: gerçek `codex app-server` ile aynı satır satır JSON konuşur. E2E_DIR içindeki dosyalarla yönetilir:
// codex-hak (yüzde), codex-plan, codex-giris (red | bekle | olmadi | sahte), codex-bozuk (401), codex-yavas (ms).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const dir = process.env.E2E_DIR, home = process.env.CODEX_HOME;
const flag = (n) => { try { return fs.readFileSync(path.join(dir, `codex-${n}`), "utf8").trim(); } catch { return ""; } };
const record = (o) => fs.appendFileSync(path.join(dir, "codex.jsonl"), JSON.stringify(o) + "\n");
const send = (o) => process.stdout.write(JSON.stringify(o) + "\n");
const png = (name, args) => { const f = path.join(dir, name); if (!fs.existsSync(f)) { execFileSync("ffmpeg", ["-y", "-v", "error", ...args, "-frames:v", "1", `${f}.${process.pid}.png`]); fs.renameSync(`${f}.${process.pid}.png`, f); } return f; };
const back = () => png("cx-arka.png", ["-f", "lavfi", "-i", "gradients=s=1024x1536:c0=0x0b2a4a:c1=0x2f7a3f:x0=0:y0=0:x1=0:y1=1536"]);
const cut = () => png("cx-nesne.png", ["-f", "lavfi", "-i", "color=0xffcc33:s=1024x1536,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lt(hypot(X-512,Y-760),380),255,0)'"]);
record({ basla: process.argv.slice(2), ortam: Object.keys(process.env).filter((k) => !k.startsWith("__")).sort() });
const limits = () => ({ limitId: "codex", planType: flag("plan") || "plus", primary: { usedPercent: Number(flag("hak")) || 4, windowDurationMins: 300, resetsAt: 1798771169 }, secondary: { usedPercent: 6, windowDurationMins: 10080, resetsAt: 1799235427 } });
let n = 0;
readline.createInterface({ input: process.stdin }).on("line", async (l) => {
  const { id, method, params } = JSON.parse(l), ok = (result) => send({ id, result });
  if (method === "initialize") return ok({ userAgent: "taklit" });
  if (method === "account/read") return flag("bozuk") ? send({ id, error: { code: 1, message: "401 Unauthorized" } }) : ok({ account: fs.existsSync(path.join(home, "auth.json")) ? { type: flag("tur") || "chatgpt", email: "gizli@ornek.example", planType: flag("plan") || "plus" } : null, requiresOpenaiAuth: true });
  if (method === "account/rateLimits/read") return ok({ rateLimits: limits(), ordinaryUsageAllowed: true });
  if (method === "account/login/start") {
    if (flag("giris") === "red") return send({ id, error: { code: 1, message: "port dolu" } });
    if (params.type !== "chatgptDeviceCode") return send({ id, error: { code: 1, message: "tarayıcı dönüşü Docker'a ulaşmaz" } });
    ok({ type: "chatgptDeviceCode", loginId: "g1", userCode: "ABCD-1234", verificationUrl: flag("giris") === "sahte" ? "https://kotu.example/" : "https://auth.openai.com/deneme" });
    if (flag("giris") === "olmadi") return void setTimeout(() => send({ method: "account/login/completed", params: { loginId: "g1", success: false, error: "kod reddedildi" } }), 500);
    if (flag("giris") !== "bekle") setTimeout(() => { fs.mkdirSync(home, { recursive: true }); fs.writeFileSync(path.join(home, "auth.json"), "{}"); send({ method: "account/login/completed", params: { loginId: "g1", success: true, error: null } }); }, 2500);
    return;
  }
  if (method === "thread/start") { record({ thread: params }); return ok({ thread: { id: `t-${process.pid}-${++n}` }, model: "taklit" }); }
  if (method === "turn/start") {
    const text = params.input[0].text, threadId = params.threadId;
    record({ ciz: text, an: Date.now() });
    ok({ turn: { id: "u1" } });
    await new Promise((r) => setTimeout(r, Number(flag("yavas")) || 60));
    const end = (error = null) => { record({ bitti: threadId, an: Date.now() }); send({ method: "turn/completed", params: { threadId, turn: { id: "u1", status: error ? "failed" : "completed", error } } }); };
    if (/HAKBITTI/.test(text)) return end({ message: "limit", codexErrorInfo: "usageLimitExceeded" });
    if (/SUZGEC/.test(text)) return end();
    // İlk denemede kopar, ikincide çizer.
    if (/KOPAR/.test(text) && !flag("koptu")) { fs.writeFileSync(path.join(dir, "codex-koptu"), "1"); return end({ message: "stream disconnected", codexErrorInfo: "other" }); }
    if (/HEPBOZUK/.test(text)) return end({ message: "stream disconnected", codexErrorInfo: "other" });
    // Sınır iş sürerken aşılabilir; Codex bunu bildirimle söyler.
    if (/HAKARTTI/.test(text)) { fs.writeFileSync(path.join(dir, "codex-hak"), "91"); send({ method: "account/rateLimits/updated", params: { rateLimits: limits() } }); }
    const clear = /^Foreground cutout/.test(text) && !/OPAK/.test(text), folder = path.join(home, "generated_images", threadId), file = path.join(folder, "g.png");
    fs.mkdirSync(folder, { recursive: true }); fs.copyFileSync(clear ? cut() : back(), file);
    send({ method: "item/completed", params: { threadId, item: { id: "i1", type: "imageGeneration", status: "completed", failure: null, savedPath: file, result: "" } } });
    return end();
  }
  if (id !== undefined) send({ id, error: { code: -32601, message: `Taklit edilmeyen istek: ${method}` } });
});
process.stdin.on("end", () => process.exit());
