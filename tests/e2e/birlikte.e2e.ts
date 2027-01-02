import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ekip } from "./ekip";

// Aynı anda çalışma: iki video, paylaşılan hazırlık, sırayla yapılan ağır işler, erken hazırlanan sahneler, seri ve günlük konu.
const e = await ekip("birlikte"), { page, db, one, until, toast, go, btn, calls, order, ready, look, get, runs, status } = e;
test.after(() => e.close());
const hold = (...keys: string[]) => { const f = path.join(e.dir, "claude-bekle"); if (keys.length) fs.writeFileSync(f, keys.join("\n")); else fs.rmSync(f, { force: true }); };
const on = (id: number) => runs(id).filter((r) => r.status === "calisiyor"), waiting = (id: number) => runs(id).filter((r) => r.status === "sirada");
const PREP = ["facts", "leads", "tip,voice", "tip"], meet = (r: any) => r.task === "Toplantıda isteği okuyor";
let a = 0, b = 0;

test("1. plan çıkınca yedi agent aynı anda hazırlanır", async () => {
  hold(...PREP); a = await order("Ahtapot kalpleri"); await until("yedi iş", () => on(a).length === 7, 40);
  assert.deepEqual(on(a).map((r) => r.agent).sort(), ["denetci1", "denetci2", "fotograf", "kurgu", "metin", "ses", "video"]);
});
test("2. ikinci video beklemez; ikisi yan yana görünür, biri durunca öteki sürer", async () => {
  b = await order("Yunus uykusu"); await until("ikinci hazırlık", () => status(a) === "uretiliyor" && waiting(b).length === 6 && on(b).length === 1, 60);
  await go("/ekip"); for (const t of ["Ahtapot", "Yunus"]) await page.getByRole("region", { name: new RegExp(`^Üretilen video: .*${t}`) }).waitFor();
  await page.getByRole("region", { name: /Yunus/ }).getByText(/^Sırasını bekliyor: /).first().waitFor(); await look("ekip-iki-video");
  await page.getByRole("region", { name: /Yunus/ }).getByRole("button", { name: "Durdur" }).click(); await toast("Durduruluyor"); await until("durdu", () => status(b) === "durduruldu", 20);
  assert.ok(runs(b).every((r) => r.ended_at)); assert.equal(on(a).length, 7, "öteki video etkilenmez"); assert.equal(status(a), "uretiliyor");
  await go(`/videolar/${b}/ekip`); await btn("Sürdür").click(); await toast("kaldığı yerden sürecek"); await until("sürdü", () => status(b) === "uretiliyor", 20);
});
test("3. ikisi de biter; seslendirme ve kurgu hiç çakışmaz, ses sürerken görüntü aranır, dokunulmayan sahne bir kez okunur", async () => {
  const dir = path.join(e.data, "videolar", String(a)); hold();
  const early = await until("erken ses", () => runs(a).find((r) => r.task === "2 sahneyi seslendiriyor" && r.status === "bitti"), 1200);
  const wavs = () => fs.readdirSync(dir).filter((f) => /^ses-.*\.wav$/.test(f)).map((f) => `${f} ${fs.statSync(path.join(dir, f)).mtimeMs}`), made = wavs(); assert.ok(made.length >= 2);
  await ready(a); await ready(b); assert.ok(made.filter((f) => wavs().includes(f)).length >= 2, "erken okunan sahne yeniden okunmaz");
  const rewrite = runs(a).find((r) => r.task === "Metni yorumlara göre düzeltiyor"); assert.ok(rewrite.at <= early.at && early.at < (runs(a).find((r) => r.id > rewrite.id && r.agent === "denetci1")?.at ?? "9"), "erken ses metin yazılırken başlar");
  const heavy = [...runs(a), ...runs(b)].filter((r) => /seslendiriyor$|^Videoyu kurguluyor$/.test(r.task) && r.started_at).sort((x, y) => x.started_at.localeCompare(y.started_at)); assert.ok(heavy.length >= 10);
  // Yer, öncekinin bitişi kayda geçmeden birkaç milisaniye önce boşalır.
  heavy.slice(1).forEach((r, i) => assert.ok(Date.parse(r.started_at) >= Date.parse(heavy[i].ended_at) - 100, `${heavy[i].task} ${heavy[i].ended_at} / ${r.task} ${r.started_at}`));
  const apart = [runs(a), runs(b)].map((l) => [l[0].at, l.at(-1).ended_at]); assert.ok(apart[0][0] < apart[1][1] && apart[1][0] < apart[0][1], "iki video aynı sürede üretildi");
  for (const id of [a, b]) {
    const voices = runs(id).filter((r) => /seslendiriyor$/.test(r.task)); assert.ok(runs(id).some((r) => /adaylara bakıyor$/.test(r.task) && voices.some((x) => x.at < r.ended_at && r.at < x.ended_at)), "ses bitmeden görüntü aranır");
    assert.equal(runs(id).filter((r) => r.agent === "planci" && r.status === "bitti").length, 1, "toplantı yinelenmez"); assert.ok(!get(id).notes.some((n: string) => /görseli alınamadı|düz zemin/.test(n)), get(id).notes.join("; "));
  }
});
test("4. hazırlıkta bulunanlar ve öneriler metin yazarına ulaşır; toplantıdaki itiraz plana girer", () => {
  const write = e.lines("cagrilar.jsonl").map((l) => JSON.parse(l)).find((c) => c.claude?.includes("hook")); for (const t of ["Bilgi 1", "Kayalıkta ahtapot", "Ozan", "ses önerisi", "kurgu önerisi"]) assert.ok(write.prompt.includes(t), t);
  assert.match(write.sistem, /Adın Defne; /); const plan = calls("summary,tasks,research,look")[0]; assert.match(plan.prompt, /karşı\): Uzun plan tempoyu düşürür/); assert.ok(!plan.prompt.includes("kendime"), "kendine yanıt sayılmaz");
  const said = db.prepare("SELECT * FROM agent_messages WHERE video_id = ? ORDER BY id").all(a) as any[]; const no = said.find((m) => m.kind === "itiraz"); assert.deepEqual([no.by_agent, no.to_agent], ["kurgu", "fotograf"]); assert.equal(said.find((m) => m.id === no.reply_to).by_agent, "fotograf"); assert.ok(said.some((m) => m.by_agent === "planci" && m.kind === "karar"));
});
test("5. serinin ikinci bölümü birincisini bekler; ekibin bütün yerleri doluyken de yeni istek planlanır ve üretilir", async () => {
  const had = one("SELECT count(*) n FROM videos").n; hold("view,proposals,risks"); await go(`/konu/${one("SELECT max(id) i FROM topics").i}`); await page.getByLabel("Ne üretelim?").fill("Köprüler iki ayrı"); await btn("Üret").click(); await toast("İstek alındı");
  await until("bölümler", () => one("SELECT count(*) n FROM videos").n === had + 2, 30); const [p1, p2] = (db.prepare("SELECT id FROM videos ORDER BY id DESC LIMIT 2").all() as any[]).map((x) => x.id).reverse();
  await until("birinci bölüm", () => status(p1) === "uretiliyor", 20); await until("sekiz yer dolu", () => on(p1).length === 8, 20); const other = await order("Mercan"); await until("başka video", () => status(other) === "uretiliyor", 20); assert.equal(status(p2), "sirada");
  const stop = async (id: number) => { await go(`/videolar/${id}/ekip`); await btn("Durdur").click(); await until("durdu", () => ["durduruldu"].includes(status(id)), 20); db.prepare("UPDATE videos SET status = 'reddedildi' WHERE id = ?").run(id); };
  await stop(p1); await until("ikinci bölüm", () => status(p2) === "uretiliyor", 20); await stop(p2); await stop(other);
});
test("6. konusunu sistemin seçtiği iki video konuyu sırayla seçer, ikincisi birincinin konusunu görür", async () => {
  hold("topic,angle", "view,proposals,risks"); const add = () => Number(db.prepare("INSERT INTO videos (channel_id, topic_id, topic, angle, status, created_at) SELECT 1, max(id), '', '', 'sirada', ? FROM topics").run(new Date().toISOString()).lastInsertRowid), x = add(), y = add();
  await until("ikisi de", () => status(x) === "uretiliyor" && status(y) === "uretiliyor", 20); await page.waitForTimeout(1500); const asks = () => e.lines("cagrilar.jsonl").map((l) => JSON.parse(l)).filter((c) => c.claude === "topic,angle"), before = asks().length;
  assert.equal([...runs(x), ...runs(y)].length, 1, "ikincisi sırasını bekler"); hold("view,proposals,risks"); await until("konular", () => one("SELECT topic FROM videos WHERE id = ?", x).topic && one("SELECT topic FROM videos WHERE id = ?", y).topic, 30);
  const two = asks().slice(before), topics = [x, y].map((id) => one("SELECT topic FROM videos WHERE id = ?", id).topic); assert.equal(two.length, 2); assert.notEqual(topics[0], topics[1]); assert.ok(topics.some((t) => two[1].prompt.includes(t)));
  for (const id of [x, y]) { await go(`/videolar/${id}/ekip`); await btn("Durdur").click(); await until("durdu", () => status(id) === "durduruldu", 20); } hold();
});
test("7. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors, []));
