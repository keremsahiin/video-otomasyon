import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "otomasyon-birlikte-"));
process.env.OTOMASYON_KOK = tmp; process.env.OTOMASYON_VERI = path.join(tmp, "data");
const D = await import("../src/core/db"), C = await import("../src/core/crew"), S = await import("../src/core/chat");
const { Halt, post, producing, say, together, work } = await import("../src/core/trace");
const { Gate } = await import("../src/core/gate"), { TemporaryError } = await import("../src/core/errors");
const { mark, persona, untouched } = await import("../src/pipeline/team"), { PEOPLE } = await import("../src/core/people");
test.after(() => fs.rmSync(tmp, { recursive: true }));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const SCENE = { narration: "Bir cümle.", visual: "vurgu", headline: "", items: [] } as any, TEAM = { plan: null, drafts: [], todo: [], from: 0, changing: false, best: null };
const make = (status: any = "uretiliyor", more = {}) => { const id = D.createVideo(1, "konu"); D.updateVideo(id, { status, script: { title: "t", hook: "h", scenes: [SCENE, SCENE], description: "", hashtags: [], x_text: "", sources: [] }, ...more }); return id; };
const note = (o: object = {}) => ({ by: "denetci1", to: "metin", scene: 1, issue: "sönük", fix: "düzelt", serious: true, ...o }) as any;

test("kapı: yer sayısı aşılmaz, sıra geliş sırasıdır, hata yeri boşaltır", async () => {
  const g = new Gate(2), order: number[] = []; let busy = 0, most = 0;
  const l = await Promise.allSettled([1, 2, 3, 4, 5].map((n) => g.run(async () => { order.push(n); most = Math.max(most, ++busy); await wait(10); busy--; if (n === 2) throw new Error("x"); return n; })));
  assert.deepEqual(order, [1, 2, 3, 4, 5]); assert.equal(most, 2); assert.deepEqual(l.map((x) => x.status), ["fulfilled", "rejected", "fulfilled", "fulfilled", "fulfilled"]); assert.equal(await g.run(async () => 7), 7);
});
test("kapı: beklerken kesilen iş hiç başlamadan sıradan çıkar, arkasındaki ilerler", async () => {
  const g = new Gate(1), cut = new AbortController(), ran: string[] = []; let free = () => {};
  const a = g.run(() => new Promise<void>((r) => { free = r; })), b = g.run(async () => { ran.push("b"); }, cut.signal), c = g.run(async () => { ran.push("c"); });
  cut.abort(new Error("kesildi")); await assert.rejects(b, /kesildi/); free(); await Promise.all([a, c]); assert.deepEqual(ran, ["c"]);
  await assert.rejects(g.run(async () => { ran.push("d"); }, cut.signal), /kesildi/); await g.run(async () => { ran.push("e"); }); assert.deepEqual(ran, ["c", "e"]);
});
test("birlikte yürüyen işlerden biri bozulsa da ötekiler bitmeden dönülmez; durdurma ve beklenecek hata öne geçer", async () => {
  let done = false; const slow = () => wait(30).then(() => { done = true; });
  await assert.rejects(together([Promise.reject(new Error("bozuk")), slow()]), /bozuk/); assert.equal(done, true);
  const bad = (e: Error) => Promise.reject(e);
  await assert.rejects(together([bad(new Error("a")), bad(new TemporaryError("b"))]), TemporaryError); await assert.rejects(together([bad(new Error("a")), bad(new TemporaryError("b")), bad(new Halt("durduruldu"))]), Halt);
  assert.deepEqual(await together([1, Promise.resolve("iki"), null]), [1, "iki", null]);
});
test("iki video birlikte sahiplenilir; aynı serinin sonraki bölümü öncekini bekler", () => {
  const s = D.db(); s.exec("DELETE FROM videos"); const series = D.createSeries(1, "Seri", "x", "hazir");
  const a = make("sirada", { series_id: series, part: 1 }), b = make("sirada", { series_id: series, part: 2 }), c = make("sirada");
  assert.deepEqual([D.claimNextVideo()?.id, D.claimNextVideo()?.id, D.claimNextVideo()?.id], [a, c, undefined]);
  D.updateVideo(a, { status: "onay_bekliyor" }); assert.equal(D.claimNextVideo()?.id, b); s.exec("UPDATE videos SET status = 'reddedildi'");
});
test("sohbet kendi videosuna yazılır; boş söz yazılmaz, üretim dışında söz yoktur", async () => {
  const a = make(), b = make();
  await Promise.all([a, b].map((id) => producing(id, async () => { const no = say("metin", "izleyici", "soru", ` soru ${id} `); await wait(5); say("izleyici", "metin", "cevap", "cevap", no); assert.equal(say("ses", "", "haber", "  "), null); })));
  for (const id of [a, b]) { const l = S.messages(id); assert.deepEqual(l.map((m) => [m.by_agent, m.to_agent, m.kind, m.text]), [["metin", "izleyici", "soru", `soru ${id}`], ["izleyici", "metin", "cevap", "cevap"]]); assert.equal(l[1].reply_to, l[0].id); }
  assert.equal(say("ses", "", "haber", "dışarıda"), null);
});
test("kullanıcının sözü cevap bekler; geçici hatada beklenir, başka hatada üç denemeden sonra bırakılır", () => {
  const id = make(); S.writeToTeam(id, "Hızlı olsun", ""); const m = S.unanswered()!; assert.equal(m.text, "Hızlı olsun");
  S.unansweredBecause(m, "hak doldu", true); assert.equal(S.unanswered(), null, "on dakika beklenir"); const again = () => D.db().prepare("UPDATE agent_messages SET retry_at = NULL WHERE id = ?").run(m.id);
  again(); assert.equal(S.unanswered()!.id, m.id); for (let i = 0; i < 3; i++) { again(); S.unansweredBecause(m, "bozuldu", false); } again(); assert.equal(S.unanswered(), null); assert.equal(S.messages(id)[0].error, "bozuldu"); assert.ok(S.messages(id)[0].answered_at);
  assert.throws(() => S.writeToTeam(id, "x", "yok"), /Bilinmeyen/); assert.throws(() => S.writeToTeam(99999, "x", ""), /bulunamadı/);
  D.db().exec("UPDATE channels SET team = 0"); try { assert.throws(() => S.writeToTeam(id, "x", ""), /Tam ekip kapalı/); } finally { D.db().exec("UPDATE channels SET team = 1"); }
});
test("önerilen değişiklik bir kez uygulanır; biri geçersizse hiçbiri uygulanmaz", () => {
  const id = make("onay_bekliyor", { file: "video.mp4", team: TEAM }), offer = (changes: object[]) => post(id, { by_agent: "ses", to_agent: "siz", kind: "cevap", text: "olur", changes: changes as any });
  const bad = offer([{ to: "ses", scene: 1, text: "yavaş" }, { to: "kurgu", scene: 9, text: "sert" }]); assert.throws(() => S.applyChanges(bad), /2 sahne var/); assert.deepEqual(C.notesOf(id), []); assert.equal(D.video(id)!.status, "onay_bekliyor"); assert.equal(S.messages(id)[0].applied_at, null);
  const ok = offer([{ to: "ses", scene: 1, text: "yavaş" }, { to: "kurgu", scene: 0, text: "sert" }]); assert.match(S.applyChanges(ok), /yeniden üretiliyor/); assert.equal(D.video(id)!.status, "sirada");
  const l = C.runs(id); assert.deepEqual(l.map((r) => [r.round, r.draft]), [[1, 1], [1, 1]], "iki değişiklik tek turdur"); assert.deepEqual(C.waitingNotes(D.video(id)!).map((n) => [n.to, n.issue]), [["ses", "yavaş"], ["kurgu", "sert"]]);
  assert.throws(() => S.applyChanges(ok), /zaten uygulandı/); assert.throws(() => S.applyChanges(offer([])), /bulunamadı/); const late = offer([{ to: "ses", scene: 0, text: "x" }]); D.updateVideo(id, { status: "yayinda" }); assert.throws(() => S.applyChanges(late), /artık çalışmıyor/);
});
test("ders: agent başına en çok on, eskisinin yerine yenisi, silinen istemden çıkar", () => {
  const id = make("onaylandi"); for (let i = 1; i <= 12; i++) S.learn(1, id, "kurgu", `ders ${i}`); S.learn(1, id, "metin", "kısa aç");
  const mine = () => S.lessons(1).filter((x) => x.agent === "kurgu"); assert.equal(mine().length, 10); assert.equal(mine()[0].text, "ders 3");
  const other = S.lessons(1).find((x) => x.agent === "metin")!; S.learn(1, id, "kurgu", "yenisi", other.id); assert.ok(S.lessons(1).some((x) => x.id === other.id), "başkasının dersi silinmez"); S.learn(1, id, "kurgu", "daha yenisi", mine()[0].id); assert.equal(mine().length, 10); assert.equal(mine()[0].text, "ders 5");
  assert.match(persona("metin", { channel_id: 1 }), /- kısa aç/); assert.doesNotMatch(persona("ses", { channel_id: 1 }), /kısa aç/); S.forget(other.id); assert.doesNotMatch(persona("metin", { channel_id: 1 }), /kısa aç/); assert.throws(() => S.forget(other.id), /zaten silinmiş/);
  D.updateVideo(id, { status: "durduruldu" }); D.removePart(id); assert.deepEqual(S.lessons(1), [], "silinen videonun dersi de gider");
});
test("yorum almayan sahneler erken hazırlanır; bütün videoya yorum varsa hiçbiri", () => {
  const s = { scenes: [{ say: {} }, { say: {} }, {}] } as any; assert.deepEqual(untouched(s, [note({ scene: 2 })]), [0]); assert.deepEqual(untouched(s, [note({ scene: 0 })]), []); assert.deepEqual(untouched(s, []), [0, 1]);
});
test("itirazın sonucu yorumun yanında durur", () => {
  const a = note(), b = note({ scene: 2 }), d = mark([{ no: 1, kind: "kagit", score: null, missing: 0, notes: [a, b] }], 1, [a, b], (n) => n.scene === 2, [{ ...a, fix: "başka", settled: "vazgecti", talk: "Haklısın" }]);
  assert.deepEqual(d[0].notes.map((n) => [n.done, n.settled, n.talk, n.fix]), [[false, "vazgecti", "Haklısın", "düzelt"], [true, undefined, undefined, "düzelt"]]);
});
test("her agent'ın ayrı adı ve üslubu vardır, üslup yalnız sohbette kalır", () => {
  const l = Object.values(PEOPLE); assert.equal(l.length, 10); assert.equal(new Set(l.map((x) => x!.name)).size, 10); assert.equal(new Set(l.map((x) => x!.style)).size, 10);
  assert.match(persona("kurgu", { channel_id: 1 }), /Adın Mert; .*kurgucu[^]*videonun metnine ve ekran yazılarına geçmez/);
});
test("sıra bekleyen seslendirme, sırası gelene kadar 'sırada' görünür", async () => {
  const id = make(); await producing(id, () => work({ agent: "ses", task: "x", wait: true }, async (w) => { assert.equal(C.runs(id)[0].status, "sirada"); w.start(); assert.equal(C.runs(id)[0].status, "calisiyor"); })); assert.equal(C.runs(id)[0].claude, 0);
});
