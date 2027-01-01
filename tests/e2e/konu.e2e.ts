import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { setup } from "./setup";

// Konu > seri > bölüm akışı uçtan uca: gerçek panel, işçi, ses, harita çizimi ve kurgu; taklit Claude ve açık veri kaynakları.
const e = await setup("konu");
const { page, one, until, toast, db, BASE } = e;
test.after(() => e.close());
const go = (p: string) => page.goto(BASE + p);
const btn = (name: string) => page.getByRole("button", { name, exact: true });
const ask = async (text: string) => { await page.getByLabel("Ne üretelim?").fill(text); await btn("Üret").click(); await toast("İstek alındı"); };
const vids = (where = "1") => db.prepare(`SELECT * FROM videos WHERE ${where} ORDER BY id`).all() as any[];
const ready = (id: number) => until(`video ${id}`, () => vids(`id = ${id}`)[0]?.status === "onay_bekliyor", 110);
let topicId = 0;

test("1. konu açılır, menüde ve kendi sayfasında görünür", async () => {
  db.prepare("UPDATE channels SET min_seconds = 8, max_seconds = 20").run();
  e.startWorker();
  await go("/"); await page.getByRole("link", { name: "Yeni konu", exact: true }).click();
  await page.getByLabel("Konu adı").fill("Tarih"); await page.getByLabel("Konu promptu").fill("Belgesel tadında KONUPROMPTU"); await page.getByLabel("Arşiv").check(); await btn("Konuyu aç").click();
  await toast("Tarih konusu açıldı."); await page.waitForURL(/\/konu\/\d+$/);
  topicId = Number(page.url().split("/").at(-1));
  assert.equal(await page.locator(".side a[aria-current]").innerText(), "Tarih");
  const t = one("SELECT * FROM topics WHERE id = ?", topicId); assert.equal(t.theme, "arsiv"); assert.match(t.accent, /^#/); assert.notEqual(t.accent, "#FFD23F");
});
test("2. tek istek iki bölümlü seri açar; fotoğraf, harita, künye ve denetim tamamlanır", async () => {
  await ask("ROTA gez, iki ayrı video olsun");
  const s = await until("plan", () => one("SELECT * FROM series WHERE plan = 'hazir'"), 20);
  assert.equal(s.name, "Deneme rotaları"); assert.deepEqual(JSON.parse(s.requirements), ["Gerçek fotoğraf kullanılsın"]);
  const [a, b] = vids(`series_id = ${s.id}`); assert.deepEqual([a.part, b.part, a.topic_id, a.tags], [1, 2, topicId, '["deneme","deniz"]']);
  assert.deepEqual(JSON.parse(a.requirements), ["Gerçek fotoğraf kullanılsın", "Sonda harita olsun"]);
  await page.getByRole("link", { name: "Deneme rotaları" }).click(); await page.waitForURL(/seri/);
  await page.locator(".parts .progress").first().waitFor(); assert.equal(await page.locator(".side a[aria-current]").innerText(), "Tarih", "seri sayfasında konusu seçili kalır");
  await ready(a.id);
  const v = vids(`id = ${a.id}`)[0], dir = path.join(e.data, "videolar", String(a.id)), kunye = JSON.parse(fs.readFileSync(path.join(dir, "kunye.json"), "utf8"));
  assert.deepEqual(JSON.parse(v.notes).filter((n: string) => /alınamadı|çizilemedi|yapılamadı/.test(n)), []);
  assert.equal(kunye.aiImages, false, "arşiv fotoğrafı yapay zeka görseli sayılmaz");
  assert.ok(kunye.credits.some((c: string) => c.startsWith("Ayşe & Can, CC BY 4.0, Wikimedia Commons https://commons.wikimedia.org/?curid=2")), kunye.credits.join());
  assert.ok(kunye.credits.some((c: string) => c.includes("OpenStreetMap")));
  const maps = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && fs.readFileSync(path.join(dir, f), "utf8").includes('"pins"')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).map);
  assert.equal(maps.length, 1); assert.equal(maps[0].pins.length, 2); assert.ok(maps[0].route.startsWith("M")); assert.equal(maps[0].km, 1.2);
  assert.deepEqual(JSON.parse(v.review).requirements.map((r: any) => r.ok), [true, true]);
  const calls = e.lines("cagrilar.jsonl").map((l) => JSON.parse(l));
  assert.ok(calls.some((c) => c.claude?.startsWith("title") && c.prompt.includes("KONUPROMPTU") && c.prompt.includes("- Sonda harita olsun")), "konu promptu ve şartlar senariste gider");
  const looked = (k: string) => calls.filter((c) => c.claude?.includes(k)).map((c) => c.resim);
  assert.ok(looked("picks").length && looked("picks").every((n) => n >= 2), `adaylara gerçekten bakılır: ${looked("picks")}`);
  assert.ok(looked("defects").every((n) => n >= 4), `ilk kare ve her sahne izlenir: ${looked("defects")}`);
  await ready(b.id);
  assert.ok(e.lines("cagrilar.jsonl").map((l) => JSON.parse(l)).some((c) => c.claude?.startsWith("title") && c.prompt.includes("2. bölümü") && c.prompt.includes("Buradan çarşıya on dakikada")), "ikinci bölüm birinciyi bilir");
});
test("3. onay: konuya göre liste, şartlar, karar verince sıradaki açılır", async () => {
  await go("/onay");
  assert.equal(await page.locator(".queue a").count(), 2); await page.locator(".queue h2", { hasText: "Tarih" }).waitFor();
  await page.getByRole("heading", { name: "Rota bir", level: 2 }).waitFor(); assert.equal(await page.locator(".checks .yes").count(), 2);
  await page.locator(".queue a", { hasText: "Rota iki" }).click(); await page.getByRole("heading", { name: "Rota iki", level: 2 }).waitFor(); assert.match(page.url(), /v=\d+/);
  await page.locator(".queue a", { hasText: "Rota bir" }).click(); await page.getByRole("heading", { name: "Rota bir", level: 2 }).waitFor();
  await btn("Onayla ve planla").click(); await toast(/Onaylandı/); await page.getByRole("heading", { name: "Rota iki", level: 2 }).waitFor();
  await go("/takvim"); await page.getByText("Ayşe & Can, CC BY 4.0").first().waitFor();
});
test("4. devam bölümü: videodan ve seriden, istekle ve isteksiz; sıradaki bölüm çıkarılır", async () => {
  await e.stopWorker();
  const s = one("SELECT * FROM series WHERE name = 'Deneme rotaları' ORDER BY id LIMIT 1"), b = vids(`series_id = ${s.id} AND part = 2`)[0];
  await go(`/videolar/${b.id}`); await page.getByRole("link", { name: "Önceki bölüm" }).waitFor(); assert.equal(await page.getByRole("link", { name: "Sonraki bölüm" }).count(), 0);
  await page.getByLabel("Devam bölümünde ne olsun?").fill("Adalar ROTA"); await btn("Devam bölümü üret").click(); await toast("3. bölüm sıraya alındı."); await page.waitForURL(`**/seri/${s.id}`);
  const c = vids(`series_id = ${s.id} AND part = 3`)[0]; assert.equal(c.topic, "Adalar ROTA"); assert.deepEqual(JSON.parse(c.requirements), ["Gerçek fotoğraf kullanılsın", "Bu bölümde istenen: Adalar ROTA"]); assert.equal(c.tags, '["deneme","deniz"]');
  await btn("Devam bölümü üret").click(); await toast("4. bölüm sıraya alındı.");
  const row = page.locator(".parts li").nth(2); await row.getByRole("button", { name: "Çıkar" }).click(); await page.waitForTimeout(450); await row.getByRole("button", { name: "Eminim, çıkar" }).click(); await toast("Bölüm çıkarıldı.");
  assert.deepEqual(vids(`series_id = ${s.id}`).map((v) => v.part), [1, 2, 3], "kalan bölümler yeniden numaralanır");
  e.startWorker(); const d = vids(`series_id = ${s.id} AND part = 3`)[0]; await ready(d.id);
  assert.ok(e.lines("cagrilar.jsonl").some((l) => l.includes('"claude":"topic,angle"') && l.includes("Serinin bu bölümü için")), "isteksiz bölümün konusunu sistem seriye göre seçer");
});
test("5. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors, []));
