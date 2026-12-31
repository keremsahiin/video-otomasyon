import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { ROOT, setup } from "./setup";

// İşçi çalışmaz; ekranlar hazır kayıtlarla, her düğme ve hata mesajı tek tek denenir.
const e = await setup("qa");
const { page, one, toast, alert, db, BASE } = e;
test.after(() => e.close());
const go = (p: string) => page.goto(BASE + p);
const btn = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const now = () => new Date().toISOString();
const PAGES = ["/", "/onay", "/videolar", "/takvim", "/paylasimlar", "/yorumlar", "/kanal", "/baglantilar", "/sistem"];
const script = JSON.stringify({ title: "t", hook: "h", scenes: [{ narration: "Birinci cümle.", visual: "vurgu", headline: "a", items: [] }], description: "d", hashtags: ["a"], x_text: "x", sources: [{ claim: "Dayanak", url: "https://www.kaynak.example/a" }, { claim: "Kötü", url: "javascript:alert(1)" }] });
function add(status: string, o: Record<string, unknown> = {}) {
  const r = { channel_id: 1, status, topic: "Konu", angle: "a", title: `Video ${status}`, description: "Açıklama", hashtags: '["bir","iki"]', x_text: "X metni", script, notes: "[]", file: "video.mp4", thumb: "kapak.jpg", duration: 2, created_at: now(), ...o };
  const id = Number(db.prepare(`INSERT INTO videos (${Object.keys(r).join(",")}) VALUES (${Object.keys(r).map(() => "?").join(",")})`).run(...(Object.values(r) as any[])).lastInsertRowid);
  const dir = path.join(e.data, "videolar", String(id));
  if (r.file) { fs.mkdirSync(dir, { recursive: true }); fs.copyFileSync(path.join(e.dir, "s.mp4"), path.join(dir, "video.mp4")); fs.copyFileSync(path.join(e.dir, "g.jpg"), path.join(dir, "kapak.jpg")); fs.writeFileSync(path.join(dir, "kunye.json"), JSON.stringify({ credits: ["Ada / Pexels"], aiImages: true })); }
  return id;
}
const addPost = (video: number, platform: string, status: string, o: Record<string, unknown> = {}) => {
  const r = { video_id: video, platform, status, scheduled_at: new Date(Date.now() + 86400_000).toISOString(), ...o };
  return Number(db.prepare(`INSERT INTO posts (${Object.keys(r).join(",")}) VALUES (${Object.keys(r).map(() => "?").join(",")})`).run(...(Object.values(r) as any[])).lastInsertRowid);
};
const video = (id: number) => one("SELECT * FROM videos WHERE id = ?", id);
const wipe = () => db.exec("DELETE FROM comments; DELETE FROM stat_history; DELETE FROM posts; DELETE FROM videos;");

test("boş hâlde her sayfa açılır, başlığı ve boş durum yazısı doğrudur", async () => {
  const want: Record<string, [string, string]> = {
    "/": ["Bugün", "Hesaplar bağlanıp ilk video yayınlanınca"], "/onay": ["Onay kuyruğu", "Onay bekleyen video yok"], "/videolar": ["Videolar", "Henüz video yok"], "/takvim": ["Takvim", "Planlanmış paylaşım yok"],
    "/paylasimlar": ["Paylaşımlar", "Henüz yayınlanmış gönderi yok"], "/yorumlar": ["Yorumlar", "Henüz yorum yok"], "/kanal": ["Kanal ayarları", "İçerik promptu"], "/baglantilar": ["Bağlantılar", "Claude setup token"], "/sistem": ["Sistem", "Henüz yedek alınmadı"],
  };
  await go("/");
  for (const p of PAGES) {
    await page.locator(`nav a[href="${p}"]`).click();
    await page.waitForURL(BASE + p);
    await page.getByRole("heading", { level: 1, name: want[p][0], exact: true }).waitFor();
    await page.getByText(want[p][1]).first().waitFor();
    assert.equal(await page.locator("nav a[aria-current]").count(), 1);
  }
  await page.getByText("Otomasyon kapalı").waitFor();
  assert.equal(await page.title(), "Video Otomasyon");
});
test("ana sayfa: konu yazma, boş bırakma, uzun konu ve iki anahtar", async () => {
  await go("/");
  await page.getByLabel("Video konusu").evaluate((i: HTMLInputElement) => { i.removeAttribute("maxlength"); });
  await page.getByLabel("Video konusu").fill("a".repeat(501)); await btn("Video üret").click();
  await alert("Konu en çok 500 karakter olabilir.");
  assert.equal(one("SELECT count(*) n FROM videos").n, 0);
  await page.getByLabel("Video konusu").fill("<b>Konu</b> & 'tırnak'"); await btn("Video üret").click(); await toast("Video sıraya alındı.");
  assert.equal(await page.locator(".error").count(), 0, "eski hata kalkmalı");
  await page.getByRole("link", { name: "<b>Konu</b> & 'tırnak'" }).waitFor();
  await btn("Video üret").click(); await toast("Video sıraya alındı, konuyu sistem seçecek.");
  await page.getByRole("link", { name: "Konu seçilecek" }).waitFor();
  for (const [n, f] of [["Günlük üretim", "production_on"], ["Otomatik paylaşım", "auto_publish"]]) {
    const s = page.getByRole("switch", { name: new RegExp(n) });
    assert.equal(await s.getAttribute("aria-checked"), "false");
    await s.click(); await toast(`${n} açıldı.`); await page.getByRole("switch", { name: `${n}: açık` }).waitFor();
    assert.equal(one(`SELECT ${f} v FROM channels`).v, 1);
    if (f === "auto_publish") await page.getByText("Kontrolden geçen videolar onay beklemeden planlanır.").waitFor();
    await s.click(); await toast(`${n} kapatıldı.`);
  }
  await page.getByText("Her video onayınızı bekler.").waitFor();
  wipe();
});
test("onay: alan hataları, kaydetme, kaynaklar ve uyarılar", async () => {
  const id = add("onay_bekliyor", { title: "<script>alert(1)</script>", notes: '["DOĞRULUK: iddia yanlış","Üretim: SORUN: ses yok","Üretim: ufak uyarı"]' });
  await go("/onay");
  await page.getByRole("heading", { name: "<script>alert(1)</script>" }).waitFor();
  assert.deepEqual(await page.locator(".notes.serious li").allInnerTexts(), ["Doğruluk sorunu: iddia yanlış", "ses yok", "ufak uyarı"]);
  await page.getByText("Bilgilerin kaynakları (2)").click();
  assert.equal(await page.getByRole("link", { name: "kaynak.example" }).getAttribute("rel"), "noreferrer noopener");
  assert.equal(await page.locator('a[href^="javascript"]').count(), 0);
  await page.getByText("Seslendirme metni").click(); await page.getByText("Birinci cümle.").waitFor();
  await page.getByLabel("Başlık").fill("  "); await btn("Metinleri kaydet").click(); await alert("Başlık boş olamaz.");
  await page.evaluate(() => document.querySelectorAll("[maxlength]").forEach((x) => x.removeAttribute("maxlength")));
  await page.getByLabel("Başlık").fill("a".repeat(101)); await btn("Metinleri kaydet").click(); await alert("Başlık en çok 100 karakter olabilir.");
  await page.getByLabel("Başlık").fill("Yeni başlık"); await page.getByLabel("X metni").fill("a".repeat(271)); await btn("Metinleri kaydet").click(); await alert("X metni en çok 270 karakter olabilir.");
  await page.getByLabel("X metni").fill("X yeni"); await page.getByLabel("Etiketler").fill("#bir, iki  üç"); await page.getByLabel("Açıklama").fill("Satır 1\nSatır 2");
  await btn("Metinleri kaydet").click(); await toast("Metinler kaydedildi.");
  const v = video(id);
  assert.deepEqual([v.title, v.x_text, v.hashtags, v.description.replace("\r", "")], ["Yeni başlık", "X yeni", '["bir","iki","üç"]', "Satır 1\nSatır 2"]);
  await btn("Değiştir ve yeniden üret").click(); await alert("Neyin değişmesini istediğinizi yazın.");
  assert.equal(await page.locator(".count").innerText(), "1");
});
test("onay: paylaşılacak yer yokken onay, reddetme adımları, reddi geri alma", async () => {
  const id = one("SELECT id FROM videos").id;
  db.prepare("UPDATE channels SET platforms = '[]'").run();
  await go("/onay"); await btn("Onayla ve planla").click(); await alert("Kanalda paylaşılacak yer seçili değil.");
  assert.equal(video(id).status, "onay_bekliyor");
  db.prepare("UPDATE channels SET platforms = '[\"youtube\",\"instagram\",\"x\",\"tiktok\"]'").run();
  await btn("Reddet").click(); await btn("Eminim, reddet").waitFor();
  assert.equal(video(id).status, "onay_bekliyor", "ilk tıklama yalnız sorar");
  await btn("Reddet").waitFor({ timeout: 7000 });
  await btn("Reddet").dblclick(); await page.waitForTimeout(300);
  assert.equal(video(id).status, "onay_bekliyor", "çift tıklama reddetmez");
  await page.waitForTimeout(300); await btn("Eminim, reddet").click(); await toast("Video reddedildi.");
  await page.getByText("Onay bekleyen video yok").waitFor();
  await go(`/videolar/${id}`); await page.getByText("Reddedildi", { exact: true }).waitFor();
  await btn("Reddi geri al").click(); await toast("Video onay kuyruğuna döndü.");
  db.prepare("UPDATE videos SET status = 'reddedildi', step = 'ses' WHERE id = ?").run(id);
  await page.reload(); await btn("Reddi geri al").click(); await toast("Video yeniden sıraya alındı.");
  assert.equal(video(id).status, "sirada", "yarıda kalmış değişiklik eski videoyla onaya sunulmaz");
});
test("başka sekmede işlenmiş video için açık kalan ekran doğru hatayı verir", async () => {
  wipe(); const id = add("onay_bekliyor");
  // Kendiliğinden yenileme durdurulur: ekran eski hâliyle kalsın.
  await go("/onay"); await page.evaluate(() => { Object.defineProperty(document, "hidden", { get: () => true }); }); db.prepare("UPDATE videos SET status = 'onaylandi' WHERE id = ?").run(id);
  await btn("Onayla ve planla").click(); await alert("Bu video artık onay beklemiyor.");
  await page.getByLabel("Şunu değiştir").fill("x"); await btn("Değiştir ve yeniden üret").click(); await page.locator("form", { hasText: "Şunu değiştir" }).getByText("Bu video artık onay beklemiyor.").waitFor();
  await btn("Reddet").click(); await page.waitForTimeout(450); await btn("Eminim, reddet").click(); await alert("Bu video şu an reddedilemez.");
  db.prepare("UPDATE videos SET status = 'uretiliyor' WHERE id = ?").run(id);
  await btn("Metinleri kaydet").click(); await alert("Video şu an yeniden üretiliyor");
  assert.equal(one("SELECT count(*) n FROM posts").n, 0);
});
test("video sayfası: her durum, yeniden üretilen video tazelenir", async () => {
  wipe();
  for (const [s, o, t] of [["sirada", { error: "Claude kullanım sınırı", file: null, script: null }, "Video henüz hazır değil"], ["uretiliyor", { step: "kurgu" }, "Üretiliyor: Kurgu"], ["hata", { error: "Bir sorun" }, "Bir sorun"], ["onaylandi", { scheduled_at: "2099-01-02T10:00:00Z" }, "2 Ocak"], ["sirada", { revision: "Kısalt" }, "İstenen değişiklik: Kısalt"]] as const) {
    const id = add(s, o); await go(`/videolar/${id}`); await page.getByText(t).first().waitFor();
    assert.equal(await btn("Onayla ve planla").count(), 0);
    assert.equal(await btn("Tekrar dene").count(), s === "hata" ? 1 : 0);
    assert.equal(await btn("Şimdi dene").count(), "error" in o && s === "sirada" ? 1 : 0);
  }
  const id = add("onay_bekliyor"); await go(`/videolar/${id}`);
  const a = await page.locator("video").getAttribute("src");
  fs.utimesSync(path.join(e.data, "videolar", String(id), "video.mp4"), new Date(), new Date(Date.now() + 5000));
  await page.reload(); assert.notEqual(await page.locator("video").getAttribute("src"), a);
  for (const p of ["/videolar/99999", "/videolar/abc", "/olmayan"]) { const r = await go(p); assert.equal(r!.status(), 404); await page.getByRole("heading", { name: "Sayfa bulunamadı" }).waitFor(); }
  await page.getByRole("link", { name: "Ana sayfaya dön" }).click(); await page.getByRole("heading", { name: "Bugün" }).waitFor();
});
test("takvim ve gönderi satırları: her durumun düğmesi, yanlış linkler, belirsiz gönderi", async () => {
  wipe(); fs.writeFileSync(path.join(e.dir, ".env"), "X_API_KEY=a\nX_API_SECRET=a\nKANAL_1_X_ACCESS_TOKEN=a\nKANAL_1_X_ACCESS_SECRET=a\n");
  const id = add("onaylandi", { scheduled_at: new Date(Date.now() + 86400_000).toISOString() });
  const x = addPost(id, "x", "hata", { uncertain: 1, error: "Gönderi platforma ulaşmış olabilir." });
  addPost(id, "youtube", "elle"); addPost(id, "instagram", "gonderiliyor"); addPost(id, "tiktok", "elle");
  await go("/takvim");
  const row = (t: string) => page.locator(".post", { hasText: t }).filter({ has: page.locator("b", { hasText: new RegExp(`^${t}$`) }) });
  await row("Instagram").getByText("Gönderiliyor").waitFor();
  assert.equal(await row("Instagram").getByRole("button").count(), 0);
  assert.equal(await row("YouTube").getByRole("button", { name: "Otomatik paylaş" }).count(), 0, "bağlı olmayan hesapta çıkmaz");
  await row("YouTube").getByRole("button", { name: "Başlığı kopyala" }).click(); await row("YouTube").getByText("Kopyalandı").waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "Video onaylandi");
  await row("TikTok").getByText("“Yapay zeka ile oluşturuldu”").waitFor();
  for (const [t, bad, msg] of [["YouTube", "https://x.com/a", "Bu link YouTube adresi değil."], ["X", "merhaba", "Link geçerli değil."], ["TikTok", "javascript:alert(1)", "Bu link TikTok adresi değil."]]) {
    await row(t).getByLabel(`${t} gönderi linki`).fill(bad); await row(t).getByRole("button", { name: "Paylaştım" }).click(); await row(t).getByText(msg).waitFor();
  }
  await row("X").getByRole("button", { name: "Tekrar dene" }).click(); await page.waitForTimeout(450);
  assert.equal(one("SELECT status s FROM posts WHERE id = ?", x).s, "hata");
  await row("X").getByRole("button", { name: "Hesabı kontrol ettim, paylaş" }).click(); await toast("Paylaşım sıraya alındı.");
  assert.deepEqual({ ...one<Record<string, unknown>>("SELECT status, uncertain, error FROM posts WHERE id = ?", x) }, { status: "bekliyor", uncertain: 0, error: null });
  await page.reload();
  await page.getByLabel("Paylaşım zamanı").fill(""); await btn("Saati değiştir").click(); await alert("Tarih ve saat seçin.");
  await row("YouTube").getByLabel("YouTube gönderi linki").fill("https://youtu.be/abc123"); await row("YouTube").getByRole("button", { name: "Paylaştım" }).click(); await toast("Paylaşıldı olarak işaretlendi.");
  assert.equal(one("SELECT external_id x FROM posts WHERE platform = 'youtube'").x, "abc123");
  await btn("Planı iptal et").click(); await page.waitForTimeout(450); await btn("Eminim, iptal et").click(); await toast("Bekleyen paylaşımlar iptal edildi. Yayına çıkanlar duruyor.");
  await go(`/videolar/${id}`); await page.getByText("Linki düzelt").click();
  await page.getByLabel("YouTube gönderi linki").fill("https://youtu.be/yeni99"); await btn("Linki kaydet").click(); await toast("Link kaydedildi.");
  assert.equal(await page.getByRole("link", { name: "Gönderiyi aç" }).getAttribute("href"), "https://youtu.be/yeni99");
});
test("paylaşımlar, yorumlar, grafik ve sayfalama çok kayıtla doğru toplar", async () => {
  wipe();
  for (let i = 0; i < 130; i++) {
    const id = add("yayinda", { title: `Kayıt ${i}`, file: null, thumb: null });
    const p = addPost(id, "youtube", "yayinda", { views: 10, likes: 2, comments: 1, shares: 1, external_id: `e${i}`, url: "https://youtu.be/a", published_at: new Date(Date.now() - i * 60_000).toISOString() });
    db.prepare("INSERT INTO stat_history VALUES (?, date('now', 'localtime'), 10, 2, 1)").run(p);
    if (i === 0) db.prepare("INSERT INTO comments (post_id, external_id, author, text, likes, created_at) VALUES (?, 'c', 'Ali', '<img src=x onerror=alert(1)>', 0, ?)").run(p, now());
  }
  await go("/"); assert.match(await page.locator(".panel", { hasText: "izlenme" }).last().innerText(), /1\.300 izlenme[\s\S]*260 beğeni[\s\S]*130 yorum/);
  await page.getByText("Tablo olarak göster").click(); assert.equal(await page.locator("details tr").count(), 14); assert.match(await page.locator("details tr").last().innerText(), /1\.300/);
  await page.locator(".chart .day").last().focus(); await page.locator(".chart .tip:visible", { hasText: "1.300" }).waitFor();
  await go("/videolar"); assert.equal(await page.locator(".card").count(), 60); await page.getByText("Sayfa 1 / 3").waitFor();
  await page.getByRole("link", { name: "Daha eski" }).click(); await page.getByText("Sayfa 2 / 3").waitFor(); await page.getByRole("link", { name: "Daha eski" }).click(); await page.getByText("Sayfa 3 / 3").waitFor();
  assert.equal(await page.locator(".card").count(), 10); assert.equal(await page.getByRole("link", { name: "Daha eski" }).count(), 0); await page.getByRole("link", { name: "Daha yeni" }).click(); await page.getByText("Sayfa 2 / 3").waitFor();
  await go("/videolar?sayfa=abc"); await page.getByText("Sayfa 1 / 3").waitFor(); await go("/videolar?sayfa=999"); await page.getByText("Sayfa 3 / 3").waitFor();
  await go("/paylasimlar"); assert.deepEqual((await page.locator("tbody").first().locator("tr").first().locator("td").allInnerTexts()), ["YouTube", "130", "1.300", "260", "130", "130"]);
  for (const t of ["Instagram", "X", "TikTok"]) { await page.getByRole("link", { name: t, exact: true }).click(); await page.getByText("Bu seçime uyan yayınlanmış gönderi yok.").waitFor(); }
  await page.getByRole("link", { name: "YouTube", exact: true }).click(); await page.waitForURL(/yer=youtube/); await page.getByRole("link", { name: "Daha eski" }).click(); await page.waitForURL(/yer=youtube&sayfa=2/); await page.getByText("Sayfa 2 / 2").waitFor();
  await page.getByRole("link", { name: "Tüm platformlar" }).click();
  await go("/yorumlar"); await page.getByText("<img src=x onerror=alert(1)>").waitFor(); await page.getByRole("link", { name: "yanıtlamak için gönderiyi aç" }).waitFor(); await page.getByRole("link", { name: "Kayıt 0" }).click(); await page.getByRole("heading", { name: "Yorumlar" }).waitFor();
});
test("kanal ayarları: her alanın hatası, tümünün kaydı, kanal açma ve silme", async () => {
  await go("/kanal");
  const save = () => btn("Ayarları kaydet").click();
  for (const [l, bad, msg, good] of [["Kanal adı", "", "Kanal adı boş olamaz.", "Kanalım"], ["İçerik promptu", " ", "İçerik promptu boş olamaz.", "Yeni prompt"], ["En kısa süre (sn)", "5", "En kısa süre 10 ile 170 arasında tam sayı olmalı.", "20"], ["En uzun süre (sn)", "181", "En uzun süre 15 ile 180 arasında tam sayı olmalı.", "22"], ["En uzun süre (sn)", "22", "En uzun süre, en kısa süreden en az 5 saniye fazla olmalı.", "45"],
    ["Günlük video sayısı", "8,5", "Günlük video sayısı 1 ile 20 arasında tam sayı olmalı.", "9"], ["Günlük video sayısı", "", "Günlük video sayısı 1 ile 20 arasında tam sayı olmalı.", "9"], ["Yayın bitişi", "08:00", "Yayın bitişi, başlangıcından sonra olmalı.", "23:00"], ["Müzik sesi (%)", "101", "Müzik sesi 0 ile 100 arasında tam sayı olmalı.", "0"]]) {
    const field = l === "İçerik promptu" ? page.locator("textarea[name=prompt]").first() : page.getByLabel(l, { exact: true });
    await field.fill(bad); await save(); await alert(msg); await field.fill(good);
  }
  for (const s of ["Hareketli yazı ve grafik", "Stok görüntü", "Yapay zeka görseli"]) await page.getByLabel(new RegExp(`^${s}`)).uncheck();
  await save(); await alert("En az bir video tarzı seçin."); await page.getByLabel("Hareketli yazı ve grafik").check();
  await page.getByLabel("TikTok").uncheck(); await page.getByLabel("Yerel ses").selectOption("F3"); await page.getByLabel("Vurgu rengi").fill("#00aa88"); await page.getByLabel("Yayın başlangıcı").fill("09:30");
  assert.equal(await page.locator('option[value="elevenlabs"]').isDisabled(), true);
  await save(); await toast("Ayarlar kaydedildi, sıradaki videodan itibaren geçerli.");
  const c = one("SELECT * FROM channels WHERE id = 1");
  assert.deepEqual([c.name, c.prompt, c.min_seconds, c.max_seconds, c.daily_count, c.publish_start, c.publish_end, c.music_volume, c.styles, c.platforms, c.voice_name, c.accent], ["Kanalım", "Yeni prompt", 20, 45, 9, "09:30", "23:00", 0, '["grafik"]', '["youtube","instagram","x"]', "F3", "#00aa88"]);
  await page.reload(); assert.deepEqual([await page.getByLabel("Yerel ses").inputValue(), await page.getByLabel("TikTok").isChecked(), await page.getByLabel("Müzik sesi (%)").inputValue()], ["F3", false, "0"]);
  assert.equal(await btn("Kanalı sil").count(), 0);
  await btn("Kanal aç").click(); await alert("Kanal adı ve içerik promptu gerekli.");
  await page.getByLabel("Yeni kanalın adı").fill("İkinci"); await page.getByLabel("Yeni kanalın promptu").fill("Başka konu"); await btn("Kanal aç").click(); await toast("İkinci kanalı açıldı.");
  await page.getByRole("link", { name: "İkinci" }).click(); await page.waitForURL(/id=/); await btn("Kanalı sil").waitFor();
  assert.equal(await page.getByLabel("Kanal adı", { exact: true }).inputValue(), "İkinci");
  await go("/"); assert.equal(await btn("Video üret").count(), 2);
  await go("/baglantilar"); await page.getByRole("link", { name: "İkinci" }).click(); await page.waitForURL(/kanal=2/);
  const f = page.locator("form", { has: page.getByLabel("Instagram kullanıcı kimliği") }); await f.getByLabel("Instagram kullanıcı kimliği").fill("42"); await f.getByRole("button").click(); await toast("Anahtar kaydedildi.");
  assert.match(fs.readFileSync(path.join(e.dir, ".env"), "utf8"), /^KANAL_2_INSTAGRAM_USER_ID=42$/m);
  await go("/paylasimlar"); await page.getByRole("link", { name: "İkinci" }).click(); await page.getByText("Bu seçime uyan").waitFor();
  await go("/kanal?id=2"); await btn("Kanalı sil").click(); await page.waitForTimeout(450); await btn("Eminim, kanalı sil").click(); await toast("Kanal silindi.");
  assert.equal(one("SELECT count(*) n FROM channels").n, 1);
  assert.doesNotMatch(fs.readFileSync(path.join(e.dir, ".env"), "utf8"), /KANAL_2_/, "silinen kanalın anahtarları da silinir");
});
test("bağlantılar: her anahtar kaydedilir ve silinir, YouTube izni, servis ekleme hataları", async () => {
  await go("/baglantilar");
  const inputs = page.locator('form:has(input[name="value"])'); const n = await inputs.count(); assert.equal(n, 13);
  for (let i = 0; i < n; i++) { const f = inputs.nth(i); await f.locator('input[name="value"]').fill(`deger-${i}`); await f.getByRole("button", { name: "Kaydet" }).click(); await f.getByText("kayıtlı").waitFor(); await e.until("alan temizlenir", async () => (await f.locator('input[name="value"]').inputValue()) === "", 3); assert.equal(await f.locator('input[name="value"]').getAttribute("type"), "password"); }
  assert.doesNotMatch(await page.content(), /deger-\d/);
  await page.getByText("Bağlı değil").waitFor();
  const oauth = await fetch(`${BASE}/api/youtube?kanal=1`, { redirect: "manual" }); const to = new URL(oauth.headers.get("location")!);
  assert.equal(to.hostname, "accounts.google.com"); assert.equal(to.searchParams.get("access_type"), "offline"); const state = to.searchParams.get("state");
  const back = async (q: string) => new URL((await fetch(`${BASE}/api/youtube?${q}`, { redirect: "manual" })).headers.get("location")!).searchParams;
  assert.match((await back("error=access_denied")).get("hata")!, /izni verilmedi/);
  assert.match((await back("code=gecerli&state=yanlis")).get("hata")!, /Güvenlik kontrolü/);
  assert.match((await back(`code=bozuk&state=${state}`)).get("hata")!, /Kod geçersiz/);
  assert.match((await back(`code=gecerli&state=${state}`)).get("hata")!, /Güvenlik kontrolü/, "aynı izin iki kez kullanılamaz");
  const s2 = new URL((await fetch(`${BASE}/api/youtube?kanal=1`, { redirect: "manual" })).headers.get("location")!).searchParams.get("state");
  assert.equal((await back(`code=gecerli&state=${s2}`)).get("mesaj"), "YouTube bağlandı.");
  await go("/baglantilar?mesaj=YouTube%20ba%C4%9Fland%C4%B1.&kanal=1"); await page.getByText("YouTube bağlandı.").waitFor(); await page.getByText("Bağlı", { exact: true }).waitFor(); await page.getByRole("link", { name: "YouTube'u yeniden bağla" }).waitFor();
  await go("/baglantilar?hata=Olmad%C4%B1"); await page.getByRole("alert").filter({ hasText: "Olmadı" }).waitFor();
  for (let i = 0; i < n; i++) { const f = page.locator('form:has(input[name="value"])').nth(i); await f.getByRole("button", { name: "Kaydet" }).click(); await f.getByText("girilmedi").waitFor(); }
  await page.getByText("Önce yukarıdaki YouTube uygulama anahtarlarını kaydedin.").waitFor();
  assert.match((await back("kanal=1")).get("hata")!, /Önce YouTube istemci/);
  await btn("Servis ekle").click(); await alert("Servis adı ve model gerekli.");
  await page.getByLabel("Servis adı").fill("Servis"); await page.getByLabel("Model").fill("m");
  for (const [u, m] of [["abc", "Adres geçerli değil."], ["http://api.ornek.com/v1", "Adres https ile başlamalı"], ["https://api.ornek.com/v1?key=1", "anahtar içermemeli"]]) { await page.getByLabel("Adres").fill(u); await btn("Servis ekle").click(); await alert(m); }
  assert.equal(await page.getByLabel("Servis adı").inputValue(), "Servis");
  await page.getByLabel("Adres").fill(e.serviceUrl); await page.getByLabel("İşi").selectOption("gorsel"); await btn("Servis ekle").click(); await toast("Servis eklendi.");
  await btn("Dene").click(); await toast("Servis yanıt veriyor."); e.serviceState(false); await btn("Dene").click(); await alert("Servis şu an yanıt veremiyor (503)"); e.serviceState(true);
  db.prepare("UPDATE channels SET image_service = 1").run();
  await btn("Sil").click(); await page.waitForTimeout(450); await btn("Eminim, sil").click(); await toast("Servis silindi."); assert.equal(one("SELECT image_service i FROM channels").i, 0);
});
test("sistem: anahtarlar, yedek, model adları", async () => {
  await go("/sistem");
  for (const [n, on, off] of [["Mac bildirimleri", "Bildirimler açıldı.", "Bildirimler kapatıldı."], ["Eski ara dosyaları sil", "Eski dosya temizliği açıldı.", "Eski dosya temizliği kapatıldı."]]) {
    const s = page.getByRole("switch", { name: n }); assert.equal(await s.getAttribute("aria-checked"), "true"); await s.click(); await toast(off); await s.click(); await toast(on);
  }
  const plist = path.join(e.dir, "agents/local.video-otomasyon.plist"), s = page.getByRole("switch", { name: "Mac açılınca başla" });
  await s.click(); await toast("Otomasyon artık oturum açılınca başlayacak."); assert.ok(fs.existsSync(plist)); execFileSync("plutil", ["-lint", plist]); assert.ok(fs.readFileSync(plist, "utf8").includes(path.join(ROOT, "Baslat.command")));
  await s.click(); await toast("Otomatik başlatma kapatıldı."); assert.ok(!fs.existsSync(plist));
  await btn("Şimdi yedekle").click(); await toast("Yedek alındı."); await page.getByText(/Son yedek: \d+ /).waitFor(); assert.equal(fs.readdirSync(path.join(e.data, "yedek")).length, 1);
  await page.getByLabel("Claude modeli").fill("kötü ad; rm"); await btn("Modelleri kaydet").click(); await alert("Model adı yalnızca");
  await page.getByLabel("Claude modeli").fill("claude-sonnet-5-6"); await btn("Modelleri kaydet").click(); await toast("Modeller kaydedildi."); await page.reload(); assert.equal(await page.getByLabel("Claude modeli").inputValue(), "claude-sonnet-5-6");
});
test("dosya sunumu ve dış erişim: aralık, indirme, yabancı adres", async () => {
  wipe(); const id = add("onay_bekliyor"); const u = `${BASE}/api/dosya/${id}/video`;
  const size = fs.statSync(path.join(e.data, "videolar", String(id), "video.mp4")).size;
  const r = await fetch(u, { headers: { range: "bytes=10-19" } }); assert.equal(r.status, 206); assert.equal(r.headers.get("content-range"), `bytes 10-19/${size}`); assert.equal((await r.arrayBuffer()).byteLength, 10);
  assert.equal((await fetch(u, { headers: { range: `bytes=${size}-` } })).status, 416);
  assert.match((await fetch(`${u}?indir=1`)).headers.get("content-disposition")!, /video-\d+\.mp4/);
  for (const p of [`/api/dosya/${id}/kunye.json`, `/api/dosya/${id}/..%2F..%2Fotomasyon.db`, "/api/dosya/999/video", "/api/dosya/a/video"]) assert.equal((await fetch(BASE + p)).status, 404, p);
  assert.equal((await fetch(`${BASE}/favicon.ico`)).status, 200);
  const status = (host: string) => new Promise<number>((ok) => http.get(`${BASE}/`, { headers: { host } }, (x) => { x.resume(); ok(x.statusCode!); }));
  assert.equal(await status("kotu.example"), 403); assert.equal(await status(new URL(BASE).host), 200);
});
test("görünüm: açık ve koyu temada, masaüstü ve telefonda taşma, etiketsiz alan, soluk yazı yok", async () => {
  const p = addPost(one("SELECT id FROM videos").id, "youtube", "yayinda", { url: "https://youtu.be/a", external_id: "a", published_at: now(), views: 5 });
  db.prepare("INSERT INTO comments (post_id, external_id, author, text, created_at) VALUES (?, 'c', 'Ali', ?, ?)").run(p, "uzun".repeat(80), now());
  const h = add("hata", { error: "https://ornek.com/" + "a".repeat(200), title: "Çekoslovakyalılaştıramadıklarımızdanmışsınız ".repeat(2) }); addPost(h, "tiktok", "elle"); addPost(h, "x", "hata", { error: "Hata" });
  const problems: string[] = [], shots = path.join(e.dir, "goruntu"); fs.mkdirSync(shots);
  for (const scheme of ["light", "dark"] as const) for (const width of [1280, 390]) {
    await page.emulateMedia({ colorScheme: scheme }); await page.setViewportSize({ width, height: 900 });
    for (const u of [...PAGES, `/videolar/${h}`, "/olmayan"]) {
      await go(u);
      const found = await page.evaluate(() => {
        const out: string[] = [], c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const rgb = (s: string) => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
        const lum = (x: number[]) => { const f = x.slice(0, 3).map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
        if (document.documentElement.scrollWidth > innerWidth) out.push(`yatay taşma ${document.documentElement.scrollWidth}`);
        for (const i of document.querySelectorAll<HTMLInputElement>("input:not([type=hidden]),select,textarea")) if (!i.labels?.length && !i.getAttribute("aria-label")) out.push(`etiketsiz alan ${i.name}`);
        for (const b of document.querySelectorAll("button,a")) if (!b.textContent!.trim() && !b.getAttribute("aria-label")) out.push("adsız düğme");
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) {
          const el = w.currentNode.parentElement!; if (!w.currentNode.textContent!.trim() || !el.checkVisibility() || el.closest("script,style,button:disabled,option:disabled")) continue;
          let bg = [255, 255, 255, 0]; for (let n: HTMLElement | null = el; n && bg[3] < 1; n = n.parentElement) { const x = rgb(getComputedStyle(n).backgroundColor); if (x[3] === 1) bg = x; }
          const a = lum(rgb(getComputedStyle(el).color)), b = lum(bg), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          if (k < 4.5) out.push(`kontrast ${k.toFixed(1)}: ${w.currentNode.textContent!.trim().slice(0, 30)}`);
        }
        return [...new Set(out)];
      });
      problems.push(...found.map((x) => `${scheme} ${width} ${u}: ${x}`));
      if (process.env.E2E_SAKLA) await page.screenshot({ path: path.join(shots, `${scheme}-${width}-${u.replace(/\W/g, "_")}.png`), fullPage: true });
    }
  }
  assert.deepEqual(problems, []);
});
test("az görülen mesajlar: kopyalama hatası, eskimiş sekme, silinmiş kayıt, beklenmeyen hata ekranı", async () => {
  await page.setViewportSize({ width: 1280, height: 900 }); wipe();
  fs.writeFileSync(path.join(e.dir, ".env"), "X_API_KEY=a\nX_API_SECRET=a\nKANAL_1_X_ACCESS_TOKEN=a\nKANAL_1_X_ACCESS_SECRET=a\n");
  const freeze = () => page.evaluate(() => { Object.defineProperty(document, "hidden", { get: () => true }); });
  const id = add("onaylandi", { scheduled_at: new Date(Date.now() + 86400_000).toISOString() }), x = addPost(id, "x", "elle");
  await go("/takvim"); await freeze();
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("izin yok")); });
  await btn("Metni kopyala").click(); await btn("Kopyalanamadı, metni seçip kopyalayın").waitFor();
  const share = page.locator("form", { has: btn("Otomatik paylaş") }), link = page.locator("form", { has: btn("Paylaştım") }), plan = page.locator("form", { has: btn("Saati değiştir") });
  db.prepare("UPDATE posts SET status = 'gonderiliyor' WHERE id = ?").run(x);
  await btn("Otomatik paylaş").click(); await share.getByText("Bu paylaşım şu an yeniden denenemez.").waitFor();
  await btn("Paylaştım").click(); await link.getByText("Bu gönderi şu an paylaşılıyor, birazdan tekrar deneyin.").waitFor();
  await btn("Saati değiştir").click(); await plan.getByText("Saati değişecek bekleyen paylaşım yok.").waitFor();
  await btn("Planı iptal et").click(); await page.waitForTimeout(450); await btn("Eminim, iptal et").click(); await plan.getByText("İptal edilecek bekleyen paylaşım kalmadı.").waitFor();
  fs.writeFileSync(path.join(e.dir, ".env"), ""); await btn("Otomatik paylaş").click(); await share.getByText("Bu hesap bağlı değil.").waitFor();
  db.prepare("DELETE FROM posts").run(); await btn("Paylaştım").click(); await link.getByText("Paylaşım bulunamadı.").waitFor();
  db.prepare("INSERT INTO channels (name, prompt) VALUES ('Geçici', 'x')").run(); const ch = one("SELECT max(id) i FROM channels").i;
  await go(`/kanal?id=${ch}`); await freeze(); await btn("Kanalı sil").waitFor(); const v = add("sirada", { channel_id: ch });
  await btn("Kanalı sil").click(); await page.waitForTimeout(450); await btn("Eminim, kanalı sil").click(); await alert("Videosu olan veya tek kalan kanal silinemez.");
  db.prepare("DELETE FROM videos WHERE id = ?").run(v); db.prepare("DELETE FROM channels WHERE id = ?").run(ch);
  await btn("Ayarları kaydet").click(); await alert("Kanal bulunamadı");
  db.prepare("INSERT INTO services (name, kind, base_url, model) VALUES ('Eski', 'metin', 'https://a.example', 'm')").run();
  await go("/kanal"); await freeze(); await page.getByLabel("Senaryoyu yazan").selectOption({ label: "Eski" });
  const second = await e.context.newPage(); await second.goto(`${BASE}/baglantilar`); await second.evaluate(() => { Object.defineProperty(document, "hidden", { get: () => true }); });
  db.prepare("DELETE FROM services").run();
  await btn("Ayarları kaydet").click(); await alert("Seçilen servis artık yok, sayfayı yenileyin.");
  await second.getByRole("button", { name: "Dene", exact: true }).click(); await second.locator(".error", { hasText: "Servis bulunamadı." }).waitFor(); await second.close();
  const before = e.errors.length;
  db.prepare("UPDATE videos SET hashtags = 'bozuk' WHERE id = ?").run(id);
  await go("/videolar"); await page.getByRole("heading", { name: "Bu sayfa açılamadı" }).waitFor(); await freeze();
  db.prepare("UPDATE videos SET hashtags = '[]' WHERE id = ?").run(id);
  await btn("Yeniden dene").click(); await page.getByRole("heading", { name: "Videolar" }).waitFor({ timeout: 4000 });
  e.errors.length = before;
});
test("klavyeyle kullanılır; panel kapanınca anlaşılır hata çıkar, yazılan silinmez", async () => {
  await page.setViewportSize({ width: 1280, height: 900 }); await go("/");
  await page.getByLabel("Video konusu").fill("Klavye"); await page.keyboard.press("Enter"); await toast("Video sıraya alındı.");
  assert.deepEqual(e.errors.filter((x) => !/404/.test(x)), [], "tarayıcı hatası");
  await page.getByLabel("Video konusu").fill("Kaybolmasın"); await e.stopPanel(); await btn("Video üret").click();
  await alert("Panele ulaşılamadı. Otomasyonun açık olduğunu kontrol edin."); assert.equal(await page.getByLabel("Video konusu").inputValue(), "Kaybolmasın");
  await page.locator(".offline", { hasText: "Panel kapalı." }).waitFor(); await page.waitForTimeout(6000);
  assert.equal(await page.getByLabel("Video konusu").inputValue(), "Kaybolmasın", "kapalı panel sayfayı bozmaz");
  await e.startPanel(); await page.locator(".offline").waitFor({ state: "detached" });
  await btn("Video üret").click(); await toast("Video sıraya alındı."); assert.equal(one("SELECT topic t FROM videos ORDER BY id DESC LIMIT 1").t, "Kaybolmasın");
});
