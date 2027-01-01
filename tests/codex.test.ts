import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { beforeEach } from "node:test";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "otomasyon-codex-")), home = path.join(tmp, "codex");
Object.assign(process.env, { OTOMASYON_VERI: path.join(tmp, "data"), OTOMASYON_GIZLI: path.join(tmp, ".env"), CODEX_HOME: home, E2E_DIR: tmp, OTOMASYON_CODEX: path.resolve("tests/e2e/codex.mjs"), OPENAI_API_KEY: "sk-gecmemeli", CLAUDE_CODE_OAUTH_TOKEN: "gecmemeli" });
const { codexBusy, codexDraw, codexLogin, codexPending, codexSignedIn, codexStatus, CodexLimit, CODEX } = await import("../src/providers/codex");
const { cutout, readAlpha } = await import("../src/providers/layers");
const { canDraw } = await import("../src/providers/visuals");
const { scriptProblems, scriptSchema, usableStyles } = await import("../src/pipeline/script");
const D = await import("../src/core/db");
test.after(() => fs.rmSync(tmp, { recursive: true }));

const flag = (n: string, v: string) => fs.writeFileSync(path.join(tmp, `codex-${n}`), v);
const calls = () => fs.readFileSync(path.join(tmp, "codex.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const signIn = () => { fs.mkdirSync(home, { recursive: true }); fs.writeFileSync(path.join(home, "auth.json"), "{}"); };
beforeEach(() => { for (const f of fs.readdirSync(tmp)) if (/^codex-|codex\.jsonl/.test(f)) fs.rmSync(path.join(tmp, f)); fs.rmSync(home, { recursive: true, force: true }); signIn(); });
const at = (n: string) => path.join(tmp, n);

test("durum: plan ve kalan hak okunur, e-posta dışarı çıkmaz", async () => {
  const s = await codexStatus(true);
  assert.ok(s.signedIn);
  assert.deepEqual([s.plan, s.usage.map((u) => [u.name, u.used])], ["plus", [["5 saatlik hak", 4], ["Haftalık hak", 6]]]);
  assert.ok(!JSON.stringify(s).includes("gizli@"));
  // Panel 5 saniyede bir yenilenir; yanıt saklandığı için Codex yeniden açılmaz.
  await codexStatus();
  assert.equal(calls().filter((c) => c.basla).length, 1);
});
test("giriş yoksa Codex hiç açılmaz, yapay zeka sahnesi kapanır", async () => {
  fs.rmSync(home, { recursive: true });
  assert.equal(codexSignedIn(), false);
  assert.deepEqual(await codexStatus(true), { signedIn: false, error: null });
  assert.equal(canDraw({ image_service: CODEX }), false);
  assert.ok(!usableStyles(D.channel(1)).includes("gorsel"));
  assert.ok(!fs.existsSync(at("codex.jsonl")));
  signIn();
  assert.ok(usableStyles(D.channel(1)).includes("gorsel"));
});
test("güvenlik: anahtarlar geçmez, araçlar ve kullanıcının eklentileri kapalı, klasör boş ve salt okunur", async () => {
  fs.writeFileSync(path.join(home, "config.toml"), '[mcp_servers.kisisel]\ncommand = "x"\n[mcp_servers.kisisel.env]\nA = "1"\n[mcp_servers."bos luk"]\n');
  assert.equal((await codexDraw([{ prompt: "a quiet sea", file: at("a.png") }])).get(at("a.png")), null);
  const [start, thread] = calls();
  assert.ok(!start.ortam.some((k: string) => /KEY|TOKEN|SECRET/.test(k)), start.ortam.join());
  const args = start.basla.join(" ");
  for (const x of ["--forced-login-method chatgpt", "--disable shell_tool", "--disable plugins", "--disable apps", "notify=[]", "mcp_servers.kisisel.enabled=false", 'mcp_servers."bos luk".enabled=false']) assert.ok(args.includes(x), x);
  assert.deepEqual([thread.thread.sandbox, thread.thread.approvalPolicy, thread.thread.ephemeral], ["read-only", "never", true]);
  assert.ok(!fs.existsSync(thread.thread.cwd), "geçici klasör silinir");
  assert.deepEqual(fs.readdirSync(path.join(home, "generated_images")), [], "Codex klasöründe kopya kalmaz");
});
test("API anahtarıyla açılmış Codex kullanılmaz: o ücretlidir", async () => {
  flag("tur", "apiKey");
  assert.equal((await codexStatus(true)).signedIn, false);
  assert.ok((await codexDraw([{ prompt: "x", file: at("b.png") }])).get(at("b.png")) instanceof CodexLimit);
});
test("koruma sınırı: dolunca istenmez, iş sürerken aşılırsa sıradakiler durur", async () => {
  flag("hak", "80");
  assert.match((await codexBusy())!, /5 saatlik hak %80 dolu, koruma sınırı %80/);
  D.setSetting("codex_sinir", "95");
  assert.equal(await codexBusy(), null);
  D.setSetting("codex_sinir", "");
  assert.ok((await codexDraw([{ prompt: "x", file: at("c.png") }])).get(at("c.png")) instanceof CodexLimit);
  assert.equal(calls().filter((c) => c.ciz).length, 0);
  flag("hak", "10");
  const jobs = ["HAKARTTI", "ikinci", "üçüncü", "dördüncü"].map((prompt, i) => ({ prompt, file: at(`d${i}.png`) }));
  const r = await codexDraw(jobs);
  assert.equal(r.get(jobs[0].file), null);
  assert.ok(r.get(jobs[3].file) instanceof CodexLimit);
  assert.equal(r.size, 4);
});
test("hak biterse kalanlar denenmez; süzgece takılan görsel ötekileri durdurmaz", async () => {
  const run = async (p: string[]) => { const jobs = p.map((prompt, i) => ({ prompt, file: at(`e-${p[0]}-${i}.png`) })); const r = await codexDraw(jobs); return jobs.map((j) => r.get(j.file)); };
  const a = await run(["HAKBITTI", "HAKBITTI", "x", "y"]);
  assert.ok(a.every((e) => e instanceof CodexLimit));
  assert.equal(calls().filter((c) => c.ciz).length, 2);
  const b = await run(["SUZGEC", "x", "y"]);
  assert.match(b[0]!.message, /görsel döndürmedi/);
  assert.deepEqual(b.slice(1), [null, null]);
});
test("geçici hatada bir kez daha denenir, sürekli bozuksa nedeni söylenir", async () => {
  const r = await codexDraw([{ prompt: "KOPAR", file: at("g1.png") }]);
  assert.equal(r.get(at("g1.png")), null); assert.ok(fs.existsSync(at("g1.png")));
  assert.equal(calls().filter((c) => c.ciz).length, 2);
  assert.match((await codexDraw([{ prompt: "HEPBOZUK", file: at("g2.png") }])).get(at("g2.png"))!.message, /stream disconnected/);
  assert.equal(calls().filter((c) => c.ciz).length, 4);
});
test("aynı anda en çok iki görsel çizilir", async () => {
  flag("yavas", "250");
  await codexDraw([0, 1, 2, 3].map((i) => ({ prompt: `p${i}`, file: at(`f${i}.png`) })));
  let open = 0, most = 0;
  for (const c of calls()) { if (c.ciz) most = Math.max(most, ++open); if (c.bitti) open--; }
  assert.equal(most, 2);
});
test("oturum düşmüşse anlaşılır neden verilir; ücretsiz planda istenmez", async () => {
  flag("bozuk", "1");
  assert.match((await codexBusy())!, /Codex girişi geçersiz/);
  fs.rmSync(at("codex-bozuk")); flag("plan", "free");
  assert.match((await codexBusy())!, /ücretsiz planında/);
});
test("giriş: kod verilir, yalnız OpenAI adresi kabul edilir, onaydan sonra durum değişir", async () => {
  fs.rmSync(home, { recursive: true });
  flag("giris", "sahte");
  await assert.rejects(codexLogin(), /beklenmeyen bir giriş adresi/);
  flag("giris", "red");
  await assert.rejects(codexLogin(), /port dolu/);
  flag("giris", "tamam");
  await codexLogin(); assert.deepEqual(codexPending(), { url: "https://auth.openai.com/deneme", code: "ABCD-1234", error: undefined });
  for (let i = 0; i < 40 && !codexSignedIn(); i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok((await codexStatus()).signedIn);
});
test("nesne kesimi: temiz nesne kırpılır, opak veya kenardan taşan reddedilir", async () => {
  const make = (n: string, a: string) => { execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", `color=red:s=256x384,format=rgba,geq=r='255':g='0':b='0':a='${a}'`, "-frames:v", "1", at(n)]); return at(n); };
  const cut = await cutout(make("n1.png", "if(lt(hypot(X-128,Y-190),60),255,0)"), at("k1.png"));
  assert.ok(cut && Math.abs(cut.w - 128) < 14 && Math.abs(cut.h - 128) < 14 && !cut.bottom, JSON.stringify(cut));
  assert.equal((await cutout(make("n2.png", "if(gt(Y,200)*lt(abs(X-128),50),255,0)"), at("k2.png")))?.bottom, true);
  assert.equal(await cutout(make("n3.png", "255"), at("k3.png")), null);
  assert.equal(await cutout(make("n4.png", "if(lt(X,60),255,0)"), at("k4.png")), null);
  assert.equal(readAlpha(new Uint8Array(64 * 96)), null, "boş görsel");
  assert.ok(!fs.existsSync(at("k3.png")) && !fs.existsSync(at("n1.png.alfa")));
});
test("senaryo: sahne sınırı denetlenir, eski senaryolar yeni alanlar olmadan da geçer", () => {
  const sc = { narration: "Bu cümle tam olarak yedi kelime eder.", visual: "gorsel", headline: "", number_value: null, number_prefix: "", number_suffix: "", items: [], search_query: "", image_prompt: "sea" };
  const s = scriptSchema.parse({ title: "t", hook: "h", scenes: [sc, sc, sc], description: "", hashtags: [], x_text: "", sources: [{ claim: "a", url: "u" }] });
  assert.deepEqual([s.scenes[0].layer_prompt, s.scenes[0].camera, s.scenes[0].layer_motion, s.scenes[0].air], ["", "yaklas", "salin", "yok"]);
  const ch = { min_seconds: 5, max_seconds: 60 };
  assert.deepEqual(scriptProblems(s, { ...ch, ai_scenes: 3 }, ["gorsel"]), []);
  assert.match(scriptProblems(s, { ...ch, ai_scenes: 2 }, ["gorsel"]).join(), /3 gorsel sahnesi var, en çok 2/);
});
test("1.1.1 verisi yükselince görseli Codex çizer, sonraki seçim korunur", () => {
  const d = D.db();
  d.exec("ALTER TABLE channels DROP COLUMN ai_scenes; UPDATE channels SET image_service = 0");
  d.prepare("INSERT INTO channels (name, prompt, image_service) VALUES ('Servisli', 'p', 7)").run();
  const read = () => execFileSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", `const D = await import(${JSON.stringify(path.resolve("src/core/db.ts"))}); console.log(JSON.stringify(D.channels().map((c) => [c.image_service, c.ai_scenes])))`], { encoding: "utf8" }).trim();
  assert.equal(read(), "[[-1,6],[7,6]]");
  d.exec("UPDATE channels SET image_service = 0 WHERE id = 1");
  assert.equal(read(), "[[0,6],[7,6]]");
});
