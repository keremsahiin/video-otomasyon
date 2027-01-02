import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { inspect } from "./gorunum";
import { setup } from "./setup";

// Ekip ekranlarının QA'sı: her düğme, yazı ve hata mesajı; kayıtlar elle hazırlanır, işçi çalışmaz.
const e = await setup("qa-ekip", { team: true }), { page, db, one, toast, alert, BASE } = e;
test.after(() => e.close());
const go = (p: string) => page.goto(BASE + p), btn = (n: string) => page.getByRole("button", { name: n, exact: true }), card = (n: string) => page.getByRole("region", { name: n, exact: true }), now = () => new Date().toISOString();
const scene = { narration: "Bir cümle.", visual: "vurgu", headline: "", items: [] }, script = JSON.stringify({ title: "Başlık", hook: "h", scenes: [scene, scene], description: "", hashtags: [], x_text: "", sources: [] });
const ROLES = ["fotograf", "video", "metin", "ses", "kurgu", "denetci1", "denetci2", "izleyici"];
const team = (more = {}) => JSON.stringify({ plan: { summary: "Özet", tasks: Object.fromEntries(ROLES.map((r) => [r, `${r} görevi`])), views: [] }, drafts: [], todo: [], from: 0, changing: false, best: null, ...more });
const make = (status: string, title: string, more: Record<string, string> = {}) => { const o: Record<string, string | number> = { channel_id: 1, topic_id: 1, topic: title, title, status, script, created_at: now(), ...more }; return Number(db.prepare(`INSERT INTO videos (${Object.keys(o).join()}) VALUES (${Object.keys(o).map(() => "?").join()})`).run(...Object.values(o)).lastInsertRowid); };
const job = (video: number, agent: string, task: string, status: string, more: Record<string, string | number> = {}) => { const o: Record<string, string | number> = { video_id: video, agent, task, status, claude: 1, at: now(), started_at: now(), ...(["sirada", "calisiyor"].includes(status) ? {} : { ended_at: now() }), ...more }; return Number(db.prepare(`INSERT INTO agent_runs (${Object.keys(o).join()}) VALUES (${Object.keys(o).map(() => "?").join()})`).run(...Object.values(o)).lastInsertRowid); };
const set = (id: number, status: string) => db.prepare("UPDATE videos SET status = ? WHERE id = ?").run(status, id);

test("çalışan video: durum yazıları, not ve kesme formları, işi bitmiş kartın hatası", async () => {
  const id = make("uretiliyor", "Canlı video"), run = job(id, "metin", "Metni yazıyor", "calisiyor", { activity: "Web'de arıyor: ay" }); job(id, "ses", "Okunuşu seçiyor", "sirada"); job(id, "kurgu", "Kurguluyor", "hata", { result: "Kurgu bozuldu" }); job(id, "dogruluk", "Denetliyor", "kesildi", { result: "Otomasyon kapandı" }); job(id, "gorsel", "Bakıyor", "durduruldu", { result: "Yeniden yaptırdınız" });
  await go("/ekip"); await card("Metin yazarı").getByText("Web'de arıyor: ay").waitFor(); await card("Seslendirme yönetmeni").getByText("Sırasını bekliyor: Okunuşu seçiyor").waitFor(); await card("Fotoğrafçı").getByText("Boşta, bu videoda henüz iş yapmadı").waitFor(); await card("Kurgucu").getByText("Boşta. Son işi: Kurguluyor").waitFor();
  for (const s of ["Hata", "Yarıda kaldı", "Kesildi", "Çalışıyor", "Sırada"]) await page.locator("td .badge", { hasText: s }).first().waitFor();
  const k = card("Kurgucu"); await k.getByText("Not yaz").click(); await k.getByLabel("Kurgucu için not").fill("Sert geçiş"); await k.getByLabel("Kurgucu için sahne").selectOption("2"); await k.getByRole("button", { name: "Gönder" }).click(); await toast("Not iletildi, sıradaki taslakta uygulanacak.");
  assert.deepEqual({ ...one<object>("SELECT agent, scene, text FROM agent_notes") }, { agent: "kurgu", scene: 2, text: "Sert geçiş" });
  const m = card("Metin yazarı"); await m.getByText("Kes ve yeniden yaptır").click(); db.prepare("UPDATE agent_runs SET ended_at = ?, status = 'bitti' WHERE id = ?").run(now(), run); await m.getByRole("button", { name: "Yeniden yaptır" }).click(); await alert("Bu iş bitti. Yeniden yaptırmak için geçmişteki satırını kullanın.");
  await go(`/videolar/${id}/ekip`); const row = page.locator(".parts li", { hasText: "Sert geçiş" }); await row.getByText("Mert, kurgucu, sahne 2").waitFor(); await row.getByText("Sırada", { exact: true }).waitFor(); await page.locator(".mine", { hasText: "Kurgucuya not yazdınız (sahne 2)" }).waitFor();
  await page.locator(".turn li", { hasText: "Kurguluyor" }).locator("summary").first().click(); await page.getByText("Kurgu bozuldu").waitFor();
  await btn("Durdur").click(); await toast("Durduruluyor, biten işler saklanır."); await page.getByText("Durduruluyor…").waitFor(); set(id, "durduruldu"); await page.reload(); await btn("Sürdür").click(); await toast("Video kaldığı yerden sürecek."); assert.equal(one("SELECT status FROM videos WHERE id = ?", id).status, "sirada");
  await page.reload(); await btn("Durdur").click(); await toast("Video durduruldu."); await page.reload(); set(id, "sirada"); await btn("Sürdür").click(); await alert("Bu video durdurulmuş değil."); await page.reload(); set(id, "yayinda"); await btn("Durdur").click(); await alert("Bu video şu an üretilmiyor.");
});
test("plan onayı: boş görev ve eskimiş sayfa", async () => {
  const id = make("plan_bekliyor", "Planlı video", { team: team() }); await go(`/videolar/${id}/ekip`);
  await page.getByRole("textbox", { name: "Videocu", exact: true }).fill(""); await btn("Planı onayla").click(); await alert("Her agent'ın bir görevi olmalı."); await page.getByRole("textbox", { name: "Videocu", exact: true }).fill("Ay çekimi bul");
  set(id, "sirada"); await btn("Planı onayla").click(); await alert("Bu video plan onayı beklemiyor."); set(id, "plan_bekliyor"); await page.reload(); await btn("Planı onayla").click(); await toast("Plan onaylandı, üretim sürüyor."); await page.reload(); await page.getByText("Planı onayladınız").waitFor(); assert.equal(await page.getByText("Yapım planı").count(), 0);
});
test("hazır video: notun sonucu, geçmişten yeniden yaptırma, silinmiş tam metin, kapalı ekip", async () => {
  const req = (t: string) => `Değişiklik isteği: ${t}`, review = JSON.stringify({ requirements: [{ requirement: req("olan"), ok: true, note: "" }, { requirement: req("olmayan"), ok: false, note: "16. saniyede kesme var" }, { requirement: req("belirsiz"), ok: false, state: "belirsiz", note: "Karede görünmüyor" }], defects: [] });
  const id = make("onay_bekliyor", "Hazır video", { team: team({ drafts: [{ no: 1, kind: "kagit", score: 7, missing: 0, notes: [] }] }), review, file: "video.mp4" }), r = job(id, "ses", "Okunuşu seçiyor", "bitti", { result: "Ses: M2" });
  for (const t of ["olan", "olmayan", "belirsiz"]) db.prepare("INSERT INTO agent_notes (video_id, agent, text, at, used_at) VALUES (?, 'kurgu', ?, ?, ?)").run(id, t, now(), now());
  db.prepare("INSERT INTO agent_notes (video_id, agent, text, at, used_at) VALUES (?, 'izleyici', 'acemi', ?, ?)").run(id, now(), now());
  await go(`/videolar/${id}/ekip`); const at = (t: string) => page.locator(".parts li").filter({ has: page.getByText(t, { exact: true }) }); await at("olan").getByText("Uygulandı").waitFor(); await at("olmayan").getByText("Eksik kaldı").waitFor(); await at("olmayan").getByText("16. saniyede kesme var").waitFor(); await at("belirsiz").getByText("Emin olunamadı").waitFor(); await at("acemi").getByText("İletildi").waitFor();
  for (const [colorScheme, width] of [["light", 1280], ["dark", 1280], ["light", 390], ["dark", 390]] as const) { await page.emulateMedia({ colorScheme }); await page.setViewportSize({ width, height: 1000 }); await page.waitForTimeout(150); assert.deepEqual(await inspect(page), [], `${colorScheme} ${width}`); } await page.emulateMedia({ colorScheme: "light" }); await page.setViewportSize({ width: 1280, height: 1000 });
  const row = page.locator(".turn li", { hasText: "Okunuşu seçiyor" }); await row.locator("summary").first().click(); await row.getByText("Ses: M2").waitFor(); await row.getByText("Tam metni göster").click(); await row.getByText("Tam metin saklanmamış. Eski dosyalar 30 gün sonra silinir.").waitFor();
  const dir = path.join(e.data, "videolar", String(id)); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, `ekip-${r}.json`), JSON.stringify({ system: "<b>görev</b>", prompt: "soru", output: "yanıt", steps: ["Okuyor: nasa.gov"] })); await page.reload(); await row.locator("summary").first().click(); await row.getByText("Tam metni göster").click(); for (const t of ["<b>görev</b>", "soru", "yanıt", "Okuyor: nasa.gov"]) await row.getByText(t, { exact: true }).waitFor();
  db.exec("UPDATE channels SET team = 0"); await row.getByText("Bu işi yeniden yaptır").click(); await btn("Yeniden yaptır ve üret").click(); await alert("Tam ekip kapalı, not verilecek agent yok."); db.exec("UPDATE channels SET team = 1");
  await btn("Yeniden yaptır ve üret").click(); await toast("Not iletildi, video bu agent'ın işiyle yeniden üretiliyor."); assert.equal(one("SELECT status FROM videos WHERE id = ?", id).status, "sirada"); await page.reload(); await page.getByRole("heading", { name: "1. değişiklik, 1. taslak" }).waitFor(); await page.getByText("Seslendirme yönetmenine işi yeniden yaptırdınız").waitFor();
  await page.getByRole("link", { name: "Videoya dön" }).click(); await page.waitForURL(new RegExp(`/videolar/${id}$`)); await page.getByRole("link", { name: "Ekibi izle" }).waitFor();
});
test("reddedilen videoda kontrol yoktur; tarayıcı hatası çıkmadı", async () => {
  const id = make("reddedildi", "Reddedilen", { team: team() }); job(id, "ses", "Okunuşu seçiyor", "bitti"); await go(`/videolar/${id}/ekip`); await page.getByText("Geçmiş", { exact: true }).waitFor(); for (const t of ["Not yaz", "Durdur", "Sürdür", "Bu işi yeniden yaptır"]) assert.equal(await page.getByText(t, { exact: true }).count(), 0, t);
  assert.deepEqual(e.errors.filter((x) => !/404/.test(x)), []);
});
