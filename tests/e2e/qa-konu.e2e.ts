import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { inspect } from "./gorunum";
import { setup } from "./setup";

// Konu, seri, onay listesi ve kütüphane ekranları: işçi çalışmaz, her düğme, alan ve mesaj tek tek denenir.
const e = await setup("qa-konu");
const { page, one, toast, alert, db, BASE } = e;
test.after(() => e.close());
const go = (p: string) => page.goto(BASE + p);
const btn = (name: string) => page.getByRole("button", { name, exact: true });
const all = (sql: string) => db.prepare(sql).all() as any[];
const now = () => new Date().toISOString();
const script = JSON.stringify({ title: "t", hook: "h", scenes: [{ narration: "Birinci cümle.", visual: "vurgu", headline: "a", items: [] }], description: "d", hashtags: ["a"], x_text: "x", sources: [] });
const insert = (table: string, r: Record<string, unknown>) => Number(db.prepare(`INSERT INTO ${table} (${Object.keys(r).join(",")}) VALUES (${Object.keys(r).map(() => "?").join(",")})`).run(...(Object.values(r) as any[])).lastInsertRowid);
function add(status: string, o: Record<string, unknown> = {}) {
  const r = { channel_id: 1, topic_id: 1, status, topic: "Konu", title: `Video ${status}`, script, file: "video.mp4", thumb: "kapak.jpg", duration: 2, created_at: now(), ...o }, id = insert("videos", r);
  if (r.file) { const dir = path.join(e.data, "videolar", String(id)); fs.mkdirSync(dir, { recursive: true }); fs.copyFileSync(path.join(e.dir, "s.mp4"), path.join(dir, "video.mp4")); fs.copyFileSync(path.join(e.dir, "g.jpg"), path.join(dir, "kapak.jpg")); }
  return id;
}
const serie = (topic: number, o: Record<string, unknown> = {}) => insert("series", { topic_id: topic, name: "Seri", request: "İstek metni", created_at: now(), ...o });
const sure = async (first: string, second: string) => { await btn(first).click(); await page.waitForTimeout(450); await btn(second).click(); };
let tarih = 0;

test("yeni konu: hatalar, tasarım seçimi, renk kendiliğinden farklı", async () => {
  await go("/konu/yeni");
  await btn("Konuyu aç").click(); await alert("Konu adı boş olamaz.");
  await page.getByLabel("Konu adı").evaluate((i) => i.removeAttribute("maxlength")); await page.getByLabel("Konu adı").fill("a".repeat(41)); await btn("Konuyu aç").click(); await alert("Konu adı en çok 40 karakter olabilir.");
  await page.getByLabel("Konu adı").fill("GENEL"); await btn("Konuyu aç").click(); await alert("Bu adda bir konu zaten var.");
  for (const t of ["Enerjik", "Arşiv", "Sade"]) await page.getByLabel(t).check();
  await page.getByLabel("Konu adı").fill("Tarih"); await page.getByLabel("Konu promptu").fill("Belgesel gibi"); await btn("Konuyu aç").click();
  await toast("Tarih konusu açıldı."); await page.waitForURL(/\/konu\/\d+$/); tarih = one("SELECT max(id) i FROM topics").i;
  assert.deepEqual([one("SELECT theme t FROM topics WHERE id = ?", tarih).t, one("SELECT prompt p FROM topics WHERE id = ?", tarih).p], ["sade", "Belgesel gibi"]);
  await page.getByText("Bu konuda henüz video yok").waitFor(); assert.equal(await page.getByText("kendi promptu yok").count(), 0);
  await go("/konu/1"); await page.getByText("Bu konunun kendi promptu yok").waitFor(); await page.getByRole("link", { name: "Prompt yaz" }).click(); await page.waitForURL(/sekme=ayar/);
});
test("konu ayarları: her hata, tümünün kaydı, boşaltınca kanala dönüş, silme", async () => {
  await go(`/konu/${tarih}?sekme=ayar`);
  const f = page.locator("form.form"), save = () => btn("Konuyu kaydet").click();
  for (const [l, v, m] of [["Konu adı", " ", "Konu adı boş olamaz."], ["Konu adı", "genel", "Bu adda bir konu zaten var."]] as const) { await f.getByLabel(l).fill(v); await save(); await alert(m); }
  await f.getByLabel("Konu adı").fill("Tarih");
  const min = f.getByLabel("En kısa süre (sn)"), max = f.getByLabel("En uzun süre (sn)");
  await min.fill("20"); await save(); await alert("En uzun süre 15 ile 180 arasında tam sayı olmalı.");
  await max.fill("22"); await save(); await alert("En uzun süre, en kısa süreden en az 5 saniye fazla olmalı.");
  await min.fill("5"); await save(); await alert("En kısa süre 10 ile 170 arasında tam sayı olmalı.");
  await min.fill("20"); await max.fill("40"); await f.getByLabel("Ses").selectOption("F3"); await f.getByLabel("Arşiv").check(); await f.getByLabel("Konunun vurgu rengi").fill("#123456"); await f.getByLabel("Bu renk kullanılsın").check(); await f.getByLabel("Günlük üretim bu konudan da video üretsin").uncheck();
  await save(); await toast("Konu kaydedildi"); assert.equal(await page.locator(".error").count(), 0);
  let t = one("SELECT * FROM topics WHERE id = ?", tarih); assert.deepEqual([t.min_seconds, t.max_seconds, t.voice_name, t.theme, t.accent, t.daily], [20, 40, "F3", "arsiv", "#123456", 0]);
  await page.reload(); assert.equal(await f.getByLabel("Ses").inputValue(), "F3"); assert.equal(await f.getByLabel("Arşiv").isChecked(), true);
  await min.fill(""); await max.fill(""); await f.getByLabel("Ses").selectOption(""); await f.getByLabel("Bu renk kullanılsın").uncheck(); await save();
  await page.waitForTimeout(500); t = one("SELECT * FROM topics WHERE id = ?", tarih); assert.deepEqual([t.min_seconds, t.max_seconds, t.voice_name, t.accent], [null, null, null, null]);
  db.prepare("UPDATE topics SET daily = 0").run(); await go("/"); await page.getByText("Günlük üretime katılan konu yok").waitFor(); db.prepare("UPDATE topics SET daily = 1").run();
  await page.reload(); await page.getByText("sırayla şu konulardan yapar: Genel, Tarih.").waitFor();
  const g = insert("topics", { channel_id: 1, name: "Geçici" }), v = add("yayinda", { topic_id: g });
  await go(`/konu/${g}?sekme=ayar`); await sure("Konuyu sil", "Eminim, konuyu sil"); await toast("Geçici silindi, içindekiler Genel konusuna taşındı."); await page.waitForURL("**/konu/1"); assert.equal(one("SELECT topic_id t FROM videos WHERE id = ?", v).t, 1);
});
test("istek kutusu: konu seçimi, boş istek, bekleyen ve hatalı plan yazıları", async () => {
  await go("/"); await page.getByLabel("Konu", { exact: true }).selectOption({ label: "Tarih" }); await page.getByLabel("Ne üretelim?").fill("Kuşatmalar"); await btn("Üret").click(); await toast("İstek alındı");
  const s = one("SELECT * FROM series ORDER BY id DESC LIMIT 1"); assert.deepEqual([s.topic_id, s.request, s.plan], [tarih, "Kuşatmalar", "bekliyor"]); assert.equal(await page.getByLabel("Ne üretelim?").inputValue(), "");
  await go(`/seri/${s.id}`); await page.getByText("İstek okunuyor, bölümlerine ayrılıyor…").waitFor(); assert.equal(await btn("Şimdi dene").count(), 0); assert.equal(await btn("Devam bölümü üret").count(), 0);
  db.prepare("UPDATE series SET error = 'Sınır doldu' WHERE id = ?").run(s.id); await page.reload(); await page.getByText("Yeniden denenecek: Sınır doldu").waitFor();
  db.prepare("UPDATE series SET plan = 'hata' WHERE id = ?").run(s.id); await go(`/konu/${tarih}`); await page.getByText("İstek planlanamadı: Sınır doldu").waitFor();
  await go(`/seri/${s.id}`); await btn("Şimdi dene").click(); await toast("İstek yeniden sıraya alındı."); assert.equal(one("SELECT plan p FROM series WHERE id = ?", s.id).p, "bekliyor");
  await sure("Seriyi sil", "Eminim, seriyi sil"); await toast("Seri silindi."); await page.waitForURL(`**/konu/${tarih}`);
  await btn("Üret").click(); await toast("Video sıraya alındı, konusunu sistem seçecek."); assert.equal(one("SELECT topic_id t FROM videos ORDER BY id DESC LIMIT 1").t, tarih); db.exec("DELETE FROM videos");
});
test("seri sayfası: bölümler, bilgileri kaydetme, taşıma, devam ve çıkarma", async () => {
  const s = serie(tarih, { name: "Kuşatmalar", requirements: '["Harita olsun"]' });
  add("yayinda", { topic_id: tarih, series_id: s, part: 1, tags: '["osmanlı"]' }); add("uretiliyor", { topic_id: tarih, series_id: s, part: 2, step: "gorseller", file: null, thumb: null, script: null, title: "" });
  const c = add("sirada", { topic_id: tarih, series_id: s, part: 3, file: null, thumb: null, script: null, error: "Bağlantı yok" });
  insert("posts", { video_id: one("SELECT min(id) i FROM videos").i, platform: "youtube", status: "yayinda", scheduled_at: now(), views: 1234 });
  await go(`/seri/${s}`);
  await page.getByText("1.234 izlenme").waitFor(); await page.getByRole("img", { name: /Adım \d \/ \d/ }).waitFor(); await page.getByText("Bağlantı yok").waitFor(); assert.equal(await btn("Çıkar").count(), 1); assert.equal(await btn("Seriyi sil").count(), 0);
  await page.locator(".tags a", { hasText: "osmanlı" }).first().click(); await page.waitForURL(/etiket=osmanl/); await go(`/seri/${s}`);
  await page.getByLabel("Seri adı").fill(" "); await btn("Seriyi kaydet").click(); await alert("Seri adı boş olamaz.");
  await page.getByLabel("Seri adı").fill("Büyük kuşatmalar"); await page.getByLabel("Bölümlerde aranacak şartlar").fill("- Harita olsun\n• Kısa olsun\n\nKısa olsun"); await page.getByLabel("Konusu").selectOption({ label: "Genel" }); await btn("Seriyi kaydet").click(); await toast("Seri kaydedildi.");
  const r = one("SELECT * FROM series WHERE id = ?", s); assert.deepEqual([r.name, r.requirements, r.topic_id], ["Büyük kuşatmalar", '["Harita olsun","Kısa olsun"]', 1]); assert.deepEqual(all("SELECT DISTINCT topic_id t FROM videos").map((x) => x.t), [1]);
  await page.getByLabel("Devam bölümü", { exact: true }).evaluate((i) => i.removeAttribute("maxlength")); await page.getByLabel("Devam bölümü", { exact: true }).fill("a".repeat(501)); await btn("Devam bölümü üret").click(); await alert("Bölüm isteği en çok 500 karakter olabilir.");
  await page.getByLabel("Devam bölümü", { exact: true }).fill("Viyana"); await btn("Devam bölümü üret").click(); await toast("4. bölüm sıraya alındı."); assert.equal(one("SELECT topic t FROM videos WHERE part = 4").t, "Viyana");
  // Çıkarma onayı açıkken üretim başlarsa bölüm korunur.
  const row = page.locator(".parts li").nth(2); await page.evaluate(() => Object.defineProperty(document, "hidden", { get: () => true })); await row.getByRole("button", { name: "Çıkar" }).click(); db.prepare("UPDATE videos SET status = 'uretiliyor' WHERE id = ?").run(c); await page.waitForTimeout(450); await row.getByRole("button", { name: "Eminim, çıkar" }).click(); await alert("Üretimi başlamış video çıkarılamaz; reddedebilirsiniz.");
  await go("/seri/99999"); await page.getByText("Sayfa bulunamadı").waitFor(); await go("/konu/abc"); await page.getByText("Sayfa bulunamadı").waitFor(); e.errors.splice(0);
});
test("video sayfası: yol, komşu bölümler, yer ve etiket değiştirme, devam bölümü", async () => {
  db.exec("DELETE FROM posts; DELETE FROM videos; DELETE FROM series"); const s = serie(tarih, { name: "Rota" });
  const a = add("onay_bekliyor", { title: "Tekil" }), b = add("onaylandi", { topic_id: tarih, series_id: s, part: 1, title: "İlk" }), c = add("onaylandi", { topic_id: tarih, series_id: s, part: 2, title: "Son" });
  await go(`/videolar/${b}`); await page.locator(".crumbs", { hasText: "Bölüm 1" }).waitFor(); assert.equal(await page.getByRole("link", { name: "Önceki bölüm" }).count(), 0); await page.getByRole("link", { name: "Sonraki bölüm" }).click(); await page.waitForURL(`**/videolar/${c}`); await page.getByRole("link", { name: "Önceki bölüm" }).waitFor();
  await go(`/videolar/${a}`); await page.getByText("Konu, seri ve etiketler").click(); await page.getByLabel("Yeri").selectOption({ label: "Tarih / Rota" }); await page.getByLabel("Etiketler", { exact: true }).fill("Gezi, #Deniz, gezi"); await btn("Yerini kaydet").click(); await toast("Yer ve etiketler kaydedildi.");
  let v = one("SELECT * FROM videos WHERE id = ?", a); assert.deepEqual([v.topic_id, v.series_id, v.part, v.tags], [tarih, s, 3, '["gezi","deniz"]']);
  await page.locator(".crumbs", { hasText: "Bölüm 3" }).waitFor(); await page.reload(); await page.getByText("Konu, seri ve etiketler").click(); await page.getByLabel("Yeri").selectOption({ label: "Genel, tekil video" }); await btn("Yerini kaydet").click(); await toast("Yer ve etiketler kaydedildi."); await page.waitForTimeout(300);
  v = one("SELECT * FROM videos WHERE id = ?", a); assert.deepEqual([v.topic_id, v.series_id, v.part], [1, null, 1]);
  await page.getByLabel("Devam bölümünde ne olsun?").fill("Devamı"); await btn("Devam bölümü üret").click(); await toast("2. bölüm sıraya alındı."); await page.waitForURL(/seri/); await page.getByRole("heading", { level: 1, name: "Tekil" }).waitFor(); assert.equal(await page.locator(".parts li").count(), 2);
});
test("onay: konulara göre liste, şart denetimi, uyarı işareti, karar verince sıradaki", async () => {
  db.exec("DELETE FROM videos; DELETE FROM series");
  const review = (ok: boolean) => JSON.stringify({ requirements: [{ requirement: "Harita olsun", ok, note: ok ? "" : "Harita yok" }], defects: [] });
  const a = add("onay_bekliyor", { title: "Bir", review: review(true) }), b = add("onay_bekliyor", { title: "İki", topic_id: tarih, review: review(false) }), c = add("onay_bekliyor", { title: "Üç", topic_id: tarih });
  await go("/"); assert.equal(await page.locator(".side .count").first().innerText(), "3"); assert.equal(await page.locator(`.side a[href="/konu/${tarih}"] .count`).innerText(), "2");
  await go("/onay"); assert.deepEqual(await page.locator(".queue h2").allInnerTexts().then((x) => x.map((s) => s.toLowerCase())), ["genel", "tarih"]);
  await page.locator(".checks .yes", { hasText: "Harita olsun" }).waitFor(); assert.equal(await page.locator(".queue a", { hasText: "Kontrol edin" }).count(), 1);
  await page.locator(".queue a", { hasText: "İki" }).click(); await page.locator(".checks .no", { hasText: "Harita yok" }).waitFor(); assert.equal(await page.locator('.queue a[aria-current="true"]').innerText().then((t) => t.includes("İki")), true);
  await sure("Reddet", "Eminim, reddet"); await toast("Video reddedildi"); await page.getByRole("heading", { level: 2, name: "Üç" }).waitFor();
  await btn("Onayla ve planla").click(); await toast(/Onaylandı/); await page.getByRole("heading", { level: 2, name: "Bir" }).waitFor();
  await page.getByLabel("Şunu değiştir").fill("Daha kısa olsun"); await btn("Değiştir ve yeniden üret").click(); await page.getByText("Onay bekleyen video yok").waitFor();
  const v = one("SELECT * FROM videos WHERE id = ?", a); assert.ok(v.requirements.includes("Daha kısa olsun"), "istenen değişiklik sonraki denetimde de aranır"); assert.equal(v.repaired, 0);
  assert.deepEqual([one("SELECT status s FROM videos WHERE id = ?", b).s, one("SELECT status s FROM videos WHERE id = ?", c).s], ["reddedildi", "onaylandi"]);
});
test("kütüphane: arama, süzgeçler, sayfalama, temizleme", async () => {
  db.exec("DELETE FROM posts; DELETE FROM videos");
  for (let i = 0; i < 65; i++) add("yayinda", { title: `Işık ${i}`, topic_id: tarih, file: null, thumb: null, tags: '["deniz"]' });
  add("hata", { title: "Tek", file: null, thumb: null });
  await go("/videolar"); await page.getByText("66 video").waitFor(); await page.getByRole("link", { name: /Sonraki|Daha eski|2/ }).first().waitFor();
  await page.getByLabel("Videolarda ara").fill("IŞIK 6"); await btn("Ara").click(); await page.waitForURL(/ara=/); await page.getByText("6 video", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Temizle" }).click(); await page.getByText("66 video").waitFor(); assert.equal(await page.getByLabel("Videolarda ara").inputValue(), "");
  await page.getByLabel("Durum").selectOption({ label: "Hata" }); await page.waitForURL(/durum=hata/); await page.getByText("1 video", { exact: true }).waitFor();
  await page.getByLabel("Etiket", { exact: true }).selectOption("deniz"); await page.getByText("Bu seçime uyan video yok.").waitFor();
  await page.getByLabel("Durum").selectOption(""); await page.getByText("65 video").waitFor(); await page.getByLabel("Konu", { exact: true }).selectOption({ label: "Genel" }); await page.getByText("Bu seçime uyan video yok.").waitFor();
  await go("/videolar?sayfa=2"); assert.equal(await page.locator("main .card").count(), 6); await go("/videolar?sayfa=999&konu=zzz&durum=x"); await page.getByText("66 video").waitFor();
  await go(`/konu/${tarih}`); await page.getByRole("link", { name: /Konunun tüm videolarını gör \(65\)/ }).click(); await page.waitForURL(/konu=/);
});
test("telefon: menü açılır, sayfa seçilince kapanır; yeni sayfalarda taşma, soluk yazı, adsız düğme yok", async () => {
  const s = serie(tarih, { name: "Çekoslovakyalılaştıramadıklarımızdan ".repeat(2).trim(), requirements: '["Şart"]' }), v = add("onay_bekliyor", { topic_id: tarih, series_id: s, tags: '["çok uzun bir etiket adı burada","b"]', title: "Uzun başlık ".repeat(7), review: JSON.stringify({ requirements: [{ requirement: "Şart ".repeat(20), ok: false, note: "Not" }], defects: ["x"] }) });
  add("uretiliyor", { topic_id: tarih, series_id: s, part: 2, step: "kurgu", file: null, thumb: null }); serie(tarih, { plan: "hata", error: "Hata ".repeat(30) });
  await page.setViewportSize({ width: 390, height: 800 }); await go("/");
  assert.equal(await page.getByRole("link", { name: "Takvim" }).isVisible(), false); await btn("Menü").click(); await page.getByRole("link", { name: "Takvim" }).click(); await page.waitForURL("**/takvim"); await btn("Menü").waitFor(); assert.equal(await page.getByRole("link", { name: "Paylaşımlar" }).isVisible(), false);
  const problems: string[] = [], shots = path.join(e.dir, "goruntu"); fs.mkdirSync(shots);
  for (const scheme of ["light", "dark"] as const) for (const width of [1280, 820, 390]) {
    await page.emulateMedia({ colorScheme: scheme }); await page.setViewportSize({ width, height: 900 });
    for (const u of ["/", "/onay", "/videolar", "/konu/yeni", `/konu/${tarih}`, `/konu/${tarih}?sekme=ayar`, `/seri/${s}`, `/videolar/${v}`]) { await go(u); problems.push(...(await inspect(page)).map((x) => `${scheme} ${width} ${u}: ${x}`)); if (process.env.E2E_SAKLA) await page.screenshot({ path: path.join(shots, `${scheme}-${width}-${u.replace(/\W/g, "_")}.png`), fullPage: true }); }
  }
  assert.deepEqual(problems, []); await page.setViewportSize({ width: 1280, height: 900 });
});
test("klavye ve birden çok kanal: menü kanala göre ayrılır, video başka kanala taşınamaz", async () => {
  const ch = insert("channels", { name: "İkinci kanal", prompt: "x" }), t = insert("topics", { channel_id: ch, name: "Genel" });
  await go("/"); assert.equal(await page.locator(".side .topics h3").count(), 2); assert.equal(await page.locator("select[name=topic_id] optgroup").count(), 2);
  const v = add("onay_bekliyor"); await go(`/videolar/${v}`); await page.getByText("Konu, seri ve etiketler").focus(); await page.keyboard.press("Enter"); await page.getByLabel("Yeri").waitFor();
  assert.equal(await page.locator("select[name=place] optgroup").count(), 2, "yalnız kendi kanalının konuları"); await page.locator("select[name=place]").evaluate((x: HTMLSelectElement, id) => { x.options[0].value = `k:${id}`; x.selectedIndex = 0; }, t); await btn("Yerini kaydet").click(); await alert("Video başka kanala taşınamaz.");
});
test("hiçbir ekranda tarayıcı hatası yok", () => assert.deepEqual(e.errors, []));
