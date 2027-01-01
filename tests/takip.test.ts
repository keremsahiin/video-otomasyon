import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "otomasyon-takip-")), ROOT = process.cwd();
process.env.OTOMASYON_KOK = tmp; process.env.OTOMASYON_VERI = path.join(tmp, "data");
const D = await import("../src/core/db"), C = await import("../src/core/crew");
const { Halt, checkpoint, detailFile, producing, work } = await import("../src/core/trace");
const { run } = await import("../src/core/run");
test.after(() => fs.rmSync(tmp, { recursive: true }));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (f: () => unknown) => { for (let i = 0; i < 100; i++) { if (f()) return; await wait(50); } throw new Error("olmadı"); };
const SCENE = { narration: "Bir cümle.", visual: "vurgu", headline: "", items: [] } as any;
const make = (status: any = "uretiliyor", more = {}) => { const id = D.createVideo(1, "konu"); D.updateVideo(id, { status, script: { title: "t", hook: "h", scenes: [SCENE, SCENE], description: "", hashtags: [], x_text: "", sources: [] }, ...more }); return id; };
/** Kesilene kadar süren agent işi. */
const long = (signal?: AbortSignal) => new Promise<string>((_, no) => signal?.addEventListener("abort", () => no(new Error("kesildi"))));

test("her iş kendi videosunun geçmişine yazılır; aynı anda süren işler karışmaz", async () => {
  const a = make(), b = make();
  await Promise.all([a, b].map((id) => producing(id, async () => {
    await Promise.all(["metin", "ses"].map((agent) => work({ agent: agent as any, task: `iş ${id}`, claude: true, tell: (r: string) => `sonuç ${r}` }, async (w) => { w.start(); w.act("Web'de arıyor: x"); w.keep({ prompt: `istek ${id}` }); await wait(20); return agent; })));
  })));
  for (const id of [a, b]) {
    const l = C.runs(id); assert.deepEqual(l.map((r) => [r.agent, r.task, r.status, r.result, r.activity]), [["metin", `iş ${id}`, "bitti", "sonuç metin", ""], ["ses", `iş ${id}`, "bitti", "sonuç ses", ""]]);
    assert.ok(l.every((r) => r.started_at && r.ended_at)); assert.match(fs.readFileSync(detailFile(id, l[0].id), "utf8"), new RegExp(`istek ${id}`));
  }
  const before = C.recentRuns(1000).length; assert.equal(await work({ agent: "ses", task: "dışarıda" }, async () => 5), 5); assert.equal(C.recentRuns(1000).length, before, "üretim dışındaki iş kaydedilmez");
});
test("hata nedeniyle yazılır ve üretime iletilir", async () => {
  const id = make(); await assert.rejects(producing(id, () => work({ agent: "kurgu", task: "x" }, async () => { throw new Error("bozuldu"); })), /bozuldu/);
  assert.deepEqual(C.runs(id).map((r) => [r.status, r.result]), [["hata", "bozuldu"]]);
});
test("durdurma açık işleri ve alt süreçleri keser, hatayı yutan adım sürmez", async () => {
  const id = make(); let went = false;
  const p = producing(id, async () => {
    await work({ agent: "fotograf", task: "x", claude: true }, (w) => long(w.signal)).catch(() => {});
    checkpoint(); went = true;
  });
  await until(() => C.runs(id).length); C.stopVideo(id); await assert.rejects(p, (e: any) => e instanceof Halt && e.status === "durduruldu"); assert.equal(went, false);
  assert.equal(C.runs(id)[0].status, "durduruldu"); assert.equal(C.runs(id).at(-1)!.task, "Üretimi durdurdunuz");
  const b = make(), t = Date.now(), q = producing(b, () => work({ agent: "ses", task: "x" }, () => run("sleep", ["20"]))); await until(() => C.runs(b).length); C.stopVideo(b); await assert.rejects(q, Halt); assert.ok(Date.now() - t < 5000);
});
test("işçi durdurulan videoyu hata saymaz, sürdürülünce sıraya döner; sıradaki video da durdurulabilir", async () => {
  const id = make("sirada"); assert.equal(C.stopVideo(id), "Video durduruldu."); assert.equal(D.video(id)!.status, "durduruldu");
  assert.throws(() => C.stopVideo(id), /üretilmiyor/); C.resumeVideo(id); assert.equal(D.video(id)!.status, "sirada"); assert.throws(() => C.resumeVideo(id), /durdurulmuş değil/);
  assert.deepEqual(C.runs(id).map((r) => r.task), ["Üretimi durdurdunuz", "Üretimi sürdürdünüz"]); D.updateVideo(id, { status: "reddedildi" });
});
test("çalışan iş kesilip kullanıcının sözüyle yeniden yapılır", async () => {
  const id = make(), said: string[] = [];
  const p = producing(id, () => work({ agent: "fotograf", task: "x", claude: true }, async (w) => { w.start(); said.push(w.again); return w.again ? "ikinci" : long(w.signal); }));
  await until(() => C.runs(id).length); C.redoRunning(C.runs(id)[0].id, "gece olsun"); assert.equal(await p, "ikinci");
  assert.deepEqual(said, ["", "gece olsun"]); assert.deepEqual(C.runs(id).map((r) => r.status), ["durduruldu", "bitti"]); assert.ok(C.notesOf(id)[0].used_at); assert.deepEqual(C.waitingNotes(D.video(id)!), []);
  assert.throws(() => C.redoRunning(C.runs(id)[1].id, ""), /Bu iş bitti/);
});
test("kesme isteği iş bittikten sonra ulaşırsa not kaybolmaz", async () => {
  const id = make();
  await producing(id, () => work({ agent: "video", task: "x", claude: true }, async () => { C.redoRunning(C.runs(id)[0].id, "yakın plan"); return 1; }));
  assert.deepEqual(C.waitingNotes(D.video(id)!).map((n) => [n.to, n.issue]), [["video", "yakın plan"]]);
});
test("not: üretimde bekler, hazır videoda yeni tur açar, kapalı videoda ve denetçide reddedilir", () => {
  const id = make(); C.noteAgent(id, "kurgu", 2, "sert geçiş");
  const [n] = C.waitingNotes(D.video(id)!); assert.deepEqual([n.by, n.to, n.scene, n.issue, n.serious], ["siz", "kurgu", 2, "sert geçiş", true]); assert.deepEqual(D.video(id)!.requirements, ["Değişiklik isteği: Sahne 2: sert geçiş"]);
  D.updateVideo(id, { team: { plan: null, drafts: [], todo: [n], from: 0, changing: false, best: null } }); assert.deepEqual(C.waitingNotes(D.video(id)!), [], "sıraya alınan not iki kez verilmez");
  assert.throws(() => C.noteAgent(id, "ses", 3, "x"), /2 sahne var/); C.noteAgent(id, "izleyici", 0, "acemi gibi izle"); assert.match(C.standing(id, "izleyici"), /acemi gibi izle/); assert.equal(C.standing(id, "denetci1"), "");
  const b = make("onay_bekliyor", { file: "video.mp4" }); assert.throws(() => C.noteAgent(b, "denetci1", 0, "x"), /yeni taslak/); assert.deepEqual(C.notesOf(b), [], "reddedilen not kalmaz");
  C.noteAgent(b, "ses", 0, "", true); const v = D.video(b)!; assert.equal(v.status, "sirada"); assert.deepEqual(v.requirements, [], "sözsüz yeniden yaptırma şart eklemez"); assert.equal(C.runs(b)[0].round, 1); assert.match(C.runs(b)[0].task, /işi yeniden yaptırdınız/);
  D.updateVideo(b, { status: "yayinda" }); assert.throws(() => C.noteAgent(b, "ses", 0, "x"), /artık çalışmıyor/);
});
test("durdurma isteği başka bir hatayla aynı ana denk gelse de duyulur; ekip kapalıyken not alınmaz", async () => {
  const id = make(); await assert.rejects(producing(id, async () => { C.stopVideo(id); throw new Error("internet koptu"); }), (e: any) => e instanceof Halt && e.status === "durduruldu");
  const b = make(); for (const s of [-1, 1.5]) assert.throws(() => C.noteAgent(b, "ses", s, "x"), /2 sahne var/);
  D.db().exec("UPDATE channels SET team = 0"); try { assert.throws(() => C.noteAgent(b, "ses", 0, "x"), /Tam ekip kapalı/); } finally { D.db().exec("UPDATE channels SET team = 1"); }
});
test("notun sonucunu denetçiler söyler: iletilen not uygulanmış sayılmaz", () => {
  const id = make(); C.noteAgent(id, "kurgu", 1, "kesme olmasın"); C.noteAgent(id, "izleyici", 0, "acemi gibi izle");
  const state = () => C.notesOf(id).map((n) => C.outcome(D.video(id)!, n)), requirement = "Değişiklik isteği: Sahne 1: kesme olmasın", said = (r: object) => D.updateVideo(id, { review: { requirements: [{ requirement, ok: false, note: "", ...r }], defects: [] } });
  assert.deepEqual(state().map((x) => x.state), ["sirada", "sirada"]); C.usedNotes(C.notesOf(id).map((n) => n.id)); assert.deepEqual(state().map((x) => x.state), ["iletildi", "iletildi"]);
  said({ note: "16. saniyede kesme var" }); assert.deepEqual(state()[0], { state: "eksik", why: "16. saniyede kesme var" }); said({ state: "belirsiz" }); assert.equal(state()[0].state, "belirsiz"); said({ ok: true }); assert.deepEqual(state().map((x) => x.state), ["uygulandi", "iletildi"]);
});
test("plan düzeltilip onaylanır veya toplantı yinelenir", () => {
  const roles = ["fotograf", "video", "metin", "ses", "kurgu", "denetci1", "denetci2", "izleyici"], tasks = Object.fromEntries(roles.map((r) => [r, "iş"])) as any, plan = { summary: "özet", tasks, views: [] };
  const id = make("plan_bekliyor", { team: { plan, drafts: [], todo: [], from: 0, changing: false, best: null } });
  C.approvePlan(id, "yeni özet", tasks); let v = D.video(id)!; assert.equal(v.status, "sirada"); assert.equal(v.team!.approved, true); assert.equal(v.team!.plan!.summary, "yeni özet"); assert.equal(C.runs(id)[0].task, "Planı düzeltip onayladınız"); assert.throws(() => C.approvePlan(id, "x", tasks), /beklemiyor/);
  D.updateVideo(id, { status: "plan_bekliyor" }); C.repeatMeeting(id, "daha kısa"); v = D.video(id)!; assert.equal(v.team!.plan, null); assert.deepEqual(v.team!.before, { summary: "yeni özet", text: "daha kısa" });
});
test("seriden çıkarılan bölümün geçmişi de silinir", () => {
  const id = make("durduruldu"); C.event(id, "x"); assert.equal(D.removePart(id), true); assert.deepEqual(C.runs(id), []);
});
test("Docker'dan Mac'teki servise ulaşılır, dış adres değişmez", async () => {
  const { reach } = await import("../src/providers/custom"); assert.equal(reach("http://localhost:11434/v1"), "http://localhost:11434/v1");
  process.env.OTOMASYON_MAC = "host.docker.internal"; try { assert.equal(reach("http://localhost:11434/v1"), "http://host.docker.internal:11434/v1"); assert.equal(reach("http://127.0.0.1/v1"), "http://host.docker.internal/v1"); assert.equal(reach("https://localhost.example/v1"), "https://localhost.example/v1"); } finally { delete process.env.OTOMASYON_MAC; }
});
test("veritabanı Docker diskine eksiksiz taşınır; disk silinirse son yedekten dönülür", () => {
  const dir = fs.mkdtempSync(path.join(tmp, "tasi-")), data = path.join(dir, "data"), dbs = path.join(dir, "db"), env = { ...process.env, OTOMASYON_KOK: dir, OTOMASYON_VERI: data, OTOMASYON_DB: dbs };
  const go = () => spawnSync(process.execPath, ["--import", "tsx", path.join(ROOT, "src/cli/hazirla.ts")], { cwd: ROOT, env, encoding: "utf8" });
  const count = () => { const d = new DatabaseSync(path.join(dbs, "otomasyon.db")); try { return (d.prepare("SELECT count(*) n FROM videos").get() as any).n; } finally { d.close(); } };
  assert.equal(go().status, 0); assert.ok(!fs.existsSync(path.join(dbs, "otomasyon.db")), "ilk kurulumda veritabanını panel açar");
  const old = new DatabaseSync(path.join(data, "otomasyon.db")); old.exec("PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0; CREATE TABLE videos (id INTEGER); CREATE TABLE settings (key TEXT, value TEXT); INSERT INTO videos VALUES (1), (2)");
  old.prepare("INSERT INTO settings VALUES ('isci_nabiz', ?)").run(new Date().toISOString()); const busy = go(); assert.notEqual(busy.status, 0); assert.match(busy.stderr, /hâlâ çalışıyor/); assert.ok(fs.existsSync(path.join(data, "otomasyon.db")));
  old.exec("UPDATE settings SET value = '2020-01-01T00:00:00Z'"); const r = go(); old.close(); assert.equal(r.status, 0, r.stderr); assert.equal(count(), 2, "henüz ana dosyaya işlenmemiş kayıtlar da gelir");
  assert.ok(!fs.existsSync(path.join(data, "otomasyon.db"))); assert.ok(fs.existsSync(path.join(data, "yedek/docker-oncesi/otomasyon.db"))); assert.equal(go().stdout, "", "ikinci açılışta dokunulmaz");
  fs.copyFileSync(path.join(dbs, "otomasyon.db"), path.join(data, "yedek/otomasyon-2027-01-01.db")); fs.rmSync(path.join(dbs, "otomasyon.db")); assert.match(go().stdout, /2027-01-01\.db yedeğinden dönüldü/); assert.equal(count(), 2);
});
