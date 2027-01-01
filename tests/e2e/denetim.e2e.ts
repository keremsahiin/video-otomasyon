import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { setup } from "./setup";

// Son izleme, otomatik düzeltme ve aksayan istekler uçtan uca: gerçek panel, işçi, ses, harita çizimi ve kurgu; taklit Claude ve açık veri kaynakları.
const e = await setup("denetim");
const { page, one, until, toast, db, BASE } = e;
test.after(() => e.close());
const go = (p: string) => page.goto(BASE + p);
const btn = (name: string) => page.getByRole("button", { name, exact: true });
const ask = async (text: string) => { await page.getByLabel("Ne üretelim?").fill(text); await btn("Üret").click(); await toast("İstek alındı"); };
const vids = (where = "1") => db.prepare(`SELECT * FROM videos WHERE ${where} ORDER BY id`).all() as any[];
const ready = (id: number) => until(`video ${id}`, () => vids(`id = ${id}`)[0]?.status === "onay_bekliyor", 240);
db.prepare("INSERT INTO topics (channel_id, name) VALUES (1, 'Tarih')").run();
const topicId = one("SELECT max(id) i FROM topics").i as number;
db.prepare("UPDATE channels SET min_seconds = 8, max_seconds = 20").run();
e.startWorker();

test("1. eksik bulunan video en çok üç turda kendiliğinden düzeltilir, düzelmeyen eksik gösterilir ve otomatik paylaşılmaz", async () => {
  db.prepare("UPDATE channels SET auto_publish = 1").run();
  await go(`/konu/${topicId}`); await ask("ROTA EKSİK olsun");
  const a = await until("plan", () => vids("topic LIKE '%EKSİK%'")[0], 20);
  await until("düzeltme", () => { const v = vids(`id = ${a.id}`)[0]; return v.repaired === 1 && v.status === "onaylandi"; }, 200);
  assert.match(vids(`id = ${a.id}`)[0].script, /Düzeltilmiş cümle/);
  assert.equal(e.lines("cagrilar.jsonl").filter((l) => l.includes("DÜZELT: ikinci")).length, 1);
  await go(`/konu/${topicId}`); await ask("ROTA UCTUR olsun");
  const c = await until("plan", () => vids("topic LIKE '%UCTUR%'")[0], 20);
  await until("üçüncü tur", () => vids(`id = ${c.id}`)[0].status === "onaylandi", 240);
  assert.equal(vids(`id = ${c.id}`)[0].repaired, 3); assert.match(vids(`id = ${c.id}`)[0].script, /Düzeltilmiş cümle 3/);
  await go(`/konu/${topicId}`); await ask("ROTA IMKANSIZ olsun");
  const b = await until("plan", () => vids("topic LIKE '%IMKANSIZ%'")[0], 20); await ready(b.id);
  const v = vids(`id = ${b.id}`)[0]; assert.equal(v.repaired, 3); assert.match(v.notes, /3 düzeltme turundan sonra hâlâ eksik/); assert.equal(JSON.parse(v.review).requirements.filter((r: any) => !r.ok).length, 2);
  assert.equal(one("SELECT count(*) n FROM posts WHERE video_id = ?", b.id).n, 0, "eksikli video insan onayına kalır");
  db.prepare("UPDATE channels SET auto_publish = 0").run();
  await go(`/onay?v=${b.id}`); await page.locator(".checks .no", { hasText: "Karelerde görünmüyor" }).first().waitFor(); await page.locator(".queue a", { hasText: "Kontrol edin" }).waitFor();
});
test("1b. düzeltmeler videoyu kötüleştirirse en iyi hâl geri gelir", async () => {
  await go(`/konu/${topicId}`); await ask("ROTA KOTU olsun");
  const a = await until("plan", () => vids("topic LIKE '%KOTU%'")[0], 20); await ready(a.id);
  const v = vids(`id = ${a.id}`)[0], dir = path.join(e.data, "videolar", String(a.id));
  assert.equal(v.repaired, 3); assert.doesNotMatch(v.script, /Düzeltilmiş cümle/); assert.match(v.notes, /en iyi hâli korundu/);
  assert.ok(e.lines("cagrilar.jsonl").some((l) => l.includes("daha kötü yaptı")), "sonraki tur, kötüleşen denemeyi bilir");
  assert.deepEqual(JSON.parse(v.review).requirements.map((r: any) => r.ok), [false, true]);
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.startsWith("ilk-")), []); assert.ok(fs.statSync(path.join(dir, v.file)).size > 100_000);
});
test("2. planlanamayan istek anlaşılır hata verir ve yeniden denenir", async () => {
  await go(`/konu/${topicId}`); await ask("PLANSIZ istek");
  await until("hata", () => { db.prepare("UPDATE series SET retry_at = NULL WHERE plan = 'bekliyor'").run(); return one("SELECT plan FROM series ORDER BY id DESC LIMIT 1").plan === "hata"; }, 30);
  const s = one("SELECT * FROM series ORDER BY id DESC LIMIT 1"); await until("bildirim", () => e.lines("bildirim.txt").some((l) => l.startsWith("İstek planlanamadı|")), 10);
  await go(`/seri/${s.id}`); await page.getByText("İstek planlanamadı: ").waitFor(); assert.equal(await btn("Devam bölümü üret").count(), 0);
  await btn("Şimdi dene").click(); await toast("İstek yeniden sıraya alındı.");
  await btn("Seriyi sil").click(); await page.waitForTimeout(450); await btn("Eminim, seriyi sil").click(); await toast("Seri silindi."); await page.waitForURL(`**/konu/${topicId}`);
});
test("3. fotoğraf kaynağı yanıt vermezse video yine çıkar, neden söylenir", async () => {
  fs.writeFileSync(path.join(e.dir, "foto-yok"), ""); fs.rmSync(path.join(e.data, "onbellek"), { recursive: true, force: true });
  // Değişiklikte arama sözü değişip yeni fotoğraf bulunamazsa aynı yerin eldeki fotoğrafı kullanılır.
  const old = vids("topic LIKE '%IMKANSIZ%'")[0].id;
  await go(`/onay?v=${old}`); await page.getByLabel("Şunu değiştir").fill("FOTO2 dıştan görünsün"); await btn("Değiştir ve yeniden üret").click(); await toast("Değişiklik alındı"); await ready(old);
  assert.equal(JSON.parse(vids(`id = ${old}`)[0].script).scenes[0].search_query, "Test Palace dış");
  assert.ok(!vids(`id = ${old}`)[0].notes.includes("Sahne 1 görseli alınamadı")); assert.match(fs.readFileSync(path.join(e.data, "videolar", String(old), "kunye.json"), "utf8"), /curid=2/);
  await go(`/konu/${topicId}`); await ask("ROTA fotoğrafsız");
  const a = await until("plan", () => vids("topic LIKE '%fotoğrafsız%'")[0], 20); await ready(a.id);
  assert.ok(JSON.parse(vids(`id = ${a.id}`)[0].notes).some((n: string) => n.includes("Sahne 1 görseli alınamadı")));
});
test("4. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors, []));
