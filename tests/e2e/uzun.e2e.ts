import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { setup } from "./setup";

// Uzun ve hazır metinli istekler uçtan uca: gerçek panel, işçi, ses ve kurgu; taklit Claude.
const e = await setup("uzun");
const { page, one, until, toast, db, BASE } = e;
test.after(() => e.close());
const go = (p: string) => page.goto(BASE + p);
const btn = (name: string) => page.getByRole("button", { name, exact: true });
const vids = (where = "1") => db.prepare(`SELECT * FROM videos WHERE ${where} ORDER BY id`).all() as any[];
const ready = (id: number) => until(`video ${id}`, () => vids(`id = ${id}`)[0]?.status === "onay_bekliyor", 110);
const SAY = ["Dünya bu turnuvayı nasıl bu kadar çok konuştu?", "Stadyumlarda 6,81 milyon seyirci vardı!", "Sence 2030 bu rekorları kırar mı?"];
const TEXT = ["DÜNYAYI BİRLEŞTİREN TURNUVA", "HAZIR İKİNCİ YAZI", "REKORLAR KIRILIR MI?"];
const ready3 = SAY.map((s, i) => `SAHNE ${i + 1}\nEkran yazısı: ${TEXT[i]}\nSeslendirme: “${s}”`).join("\n\n");
const demands = Array.from({ length: 40 }, (_, i) => `- Kural ${i + 1} uygulansın.`).join("\n");

test("1. 100 bin karakterlik istek kesilmeden kaydolur; kutu büyür, listede kısa görünür", async () => {
  const long = `Uzun deneme isteği. ${"Ayrıntılı tarif. ".repeat(6000)}SON CÜMLE`;
  await go("/konu/1"); const box = page.getByLabel("Ne üretelim?");
  const before = (await box.boundingBox())!.height;
  await box.fill(long); assert.equal((await box.inputValue()).length, long.length);
  const after = (await box.boundingBox())!.height; assert.ok(after > before * 2 && after <= 650, `kutu ${before} → ${after}`);
  await btn("Üret").click(); await toast("İstek alındı");
  const s = one("SELECT * FROM series ORDER BY id DESC"); assert.equal(s.request, long);
  await go(`/seri/${s.id}`); const more = page.locator(".quote details");
  assert.ok((await page.locator(".quote").boundingBox())!.height < 200); assert.equal(await more.getAttribute("open"), null);
  await more.locator("summary").click(); await page.locator(".quote .full").getByText("SON CÜMLE").waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  db.prepare("DELETE FROM series WHERE id = ?").run(s.id);
});
test("2. hazır metin birebir okunur ve yazılır, süre istekten gelir, 40 şartın hepsi denetlenir", async () => {
  fs.writeFileSync(path.join(e.dir, ".env"), "PEXELS_API_KEY=pexels-test\nOPENAI_API_KEY=sk-test\n");
  e.startWorker();
  await go("/konu/1"); await page.getByLabel("Ne üretelim?").fill(`Tam 12 saniye olsun.\n\n${ready3}\n\n${demands}`); await btn("Üret").click(); await toast("İstek alındı");
  const v0 = await until("plan", () => vids()[0], 20); await ready(v0.id);
  const v = vids(`id = ${v0.id}`)[0], sc = JSON.parse(v.script);
  assert.deepEqual(sc.scenes.map((x: any) => x.narration), SAY); assert.equal(sc.hook, TEXT[0]); assert.equal(sc.scenes[1].headline, TEXT[1]);
  assert.deepEqual([v.min_seconds, v.max_seconds], [11, 13]);
  assert.equal(JSON.parse(v.requirements).length, 40); assert.equal(JSON.parse(v.review).requirements.length, 40);
  // Üçüncü sahne sayı sahnesi; taklit senarist hazır yazıyı koymadı, bu kullanıcıya söylenir.
  await go(`/onay?v=${v.id}`); await page.locator(".notes", { hasText: '3. sahnede "REKORLAR KIRILIR MI?" yazısı ekranda eksik' }).waitFor();
  // Karşılanan 40 şart toplu durur, onay düğmesi ekranın altına itilmez; tıklayınca hepsi görünür.
  const last = page.locator(".checks li", { hasText: "Kural 40 uygulansın." }); assert.equal(await last.isVisible(), false); assert.ok((await btn("Onayla ve planla").boundingBox())!.y < 1100);
  await page.getByText("40 şart karşılandı").click(); await last.waitFor(); assert.equal(await page.locator(".checks li").count(), 40);
});
test("3. değişiklik isteği: metne dokunmayan hazır metni korur, süreyi değiştirir; bir kısmını değiştiren serbest bırakır, tamamını yazan yenisini koyar", async () => {
  const id = vids()[0].id, change = async (text: string) => { await go(`/onay?v=${id}`); await page.getByLabel("Şunu değiştir").fill(text); await btn("Değiştir ve yeniden üret").click(); await toast("Değişiklik alındı"); await until("başladı", () => vids(`id = ${id}`)[0].status !== "onay_bekliyor", 10); await ready(id); return vids(`id = ${id}`)[0]; };
  const seconds = (x: any) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path.join(e.data, "videolar", String(x.id), x.file)], { encoding: "utf8" }));
  let v = await change("Görseller değişsin, 15 saniye olsun");
  assert.deepEqual(JSON.parse(v.script).scenes.map((x: any) => x.narration), SAY); assert.equal(v.max_seconds, 16); assert.ok(Math.abs(seconds(v) - 15) <= 0.2, `süre ${seconds(v)}`); assert.doesNotMatch(v.notes, /istenen tam 15 sn/); assert.equal(JSON.parse(v.requirements).length, 41);
  // Tek sahnenin yeni metni bütün videonun metni sayılmaz.
  v = await change("SAHNE 2\nSeslendirme: “Tribünler doldu taştı!”");
  assert.match(v.script, /bu yeni cümle/); assert.deepEqual(JSON.parse(v.given), []); assert.equal(JSON.parse(v.script).scenes.length, 3); assert.doesNotMatch(v.notes, /Hazır metin/);
  v = await change(`Bütün metin şöyle olsun:\n${ready3}`); assert.deepEqual(JSON.parse(v.script).scenes.map((x: any) => x.narration), SAY);
});
test("4. uzun devam bölümü isteği eksiksiz okunur", async () => {
  const id = vids()[0].id, wish = `Devamında ne oldu? ${"Ayrıntı. ".repeat(1000)}\nTam 14 saniye olsun.\n${ready3}`;
  await go(`/videolar/${id}`); await page.getByLabel("Devam bölümünde ne olsun?").fill(wish); await btn("Devam bölümü üret").click(); await toast("bölüm sıraya alındı.");
  const b = await until("bölüm", () => vids(`part = 2`)[0], 10); assert.equal(b.wish, wish); assert.ok(b.topic.length < 201);
  await ready(b.id); const v = vids(`id = ${b.id}`)[0];
  assert.deepEqual(JSON.parse(v.script).scenes.map((x: any) => x.narration), SAY); assert.equal(v.max_seconds, 15);
});
test("5. hazır metin birebir okunamazsa üretim başlamaz, neden söylenir", async () => {
  await go("/konu/1"); await page.getByLabel("Ne üretelim?").fill(`ÇARPIT\n${ready3}`); await btn("Üret").click(); await toast("İstek alındı");
  const s = one("SELECT max(id) i FROM series").i;
  await until("hata", () => { db.prepare("UPDATE series SET retry_at = NULL WHERE id = ?").run(s); return one("SELECT plan p FROM series WHERE id = ?", s).p === "hata"; }, 40);
  await go(`/seri/${s}`); await page.getByText("İstekteki hazır metin birebir okunamadı").waitFor();
  assert.equal(vids(`series_id = ${s}`).length, 0);
});
test("6. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors, []));
