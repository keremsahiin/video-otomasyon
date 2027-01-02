import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ekip } from "./ekip";

// Ekip takibi: canlı kartlar, kesip yeniden yaptırma, not, durdur ve sürdür, geçmiş.
const e = await ekip("takip"), { page, db, one, until, toast, alert, go, btn, calls, writes, get, order, ready, look, turn, runs, status } = e;
test.after(() => e.close());
const hold = (keys: string | null) => { const f = path.join(e.dir, "claude-bekle"); if (keys) fs.writeFileSync(f, keys); else fs.rmSync(f, { force: true }); };
const card = (n: string) => page.getByRole("region", { name: n, exact: true });
let first = 0;

test("1. ekip sayfası kimin çalıştığını canlı gösterir; çalışan iş kesilip sözle yeniden yaptırılır", async () => {
  await go("/ekip"); await page.getByText("Şu an üretilen video yok, ekip boşta.").waitFor(); await page.getByText("Henüz kayıtlı agent işi yok.").waitFor();
  hold("view,proposals,risks"); first = await order("Ahtapot kalpleri");
  await until("toplantı", () => runs(first).filter((r) => r.status === "calisiyor").length === 8, 30);
  await go("/ekip"); await card("Fotoğrafçı").getByText("Toplantıda isteği okuyor").waitFor(); await card("Fotoğrafçı").getByText(/^\d+ sn$/).waitFor(); await card("İzleyici").getByText("Toplantıda isteği okuyor").waitFor(); assert.equal(await page.locator(".crewgrid .on").count(), 8, "toplantıda herkes aynı anda çalışır");
  await look("ekip-canli");
  await card("Fotoğrafçı").getByText("Kes ve yeniden yaptır").click(); await card("Fotoğrafçı").getByLabel("Neyi farklı yapsın?").fill("Gece çekimi istiyorum"); await card("Fotoğrafçı").getByRole("button", { name: "Yeniden yaptır" }).click(); await toast("İş kesiliyor");
  await until("kesildi", () => runs(first).filter((r) => r.agent === "fotograf").map((r) => r.status).join() === "durduruldu,sirada" || runs(first).filter((r) => r.agent === "fotograf").length === 2, 10);
});
test("2. üretim sürerken yazılan not sahibine gider", async () => {
  await go(`/videolar/${first}/ekip`); await card("Kurgucu").getByText("Not yaz").click(); await card("Kurgucu").getByRole("button", { name: "Gönder" }).click(); await alert("Notunuzu yazın.");
  await card("Kurgucu").getByLabel("Kurgucu için not").fill("Geçişler çok sert olsun"); await card("Kurgucu").getByRole("button", { name: "Gönder" }).click(); await toast("sıradaki taslakta uygulanacak");
  await card("İzleyici").getByText("Not yaz").click(); await card("İzleyici").getByLabel("İzleyici için not").fill("Acemi gibi izle"); await card("İzleyici").getByRole("button", { name: "Gönder" }).click(); await toast("sonraki izlemelerde");
  const note = page.locator(".parts li", { hasText: "Geçişler çok sert olsun" }); await note.getByText("Sırada", { exact: true }).waitFor();
  hold(null); await until("not iletildi", () => one("SELECT used_at FROM agent_notes WHERE agent = 'kurgu'").used_at, 60); await note.getByText("İletildi").waitFor();
  assert.ok(calls("view,proposals,risks").some((c) => c.prompt.includes("Gece çekimi istiyorum")), "kesilen iş kullanıcının sözünü görür");
  assert.ok(calls("music,effects,scenes").some((c) => c.prompt.includes("Geçişler çok sert olsun"))); assert.ok(get(first).requirements.includes("Geçişler çok sert olsun"));
});
test("3. durdurulan üretim keser, biten iş saklanır, sürdürülünce kaldığı yerden biter", async () => {
  await until("kurgu", () => /Kareleri çiziyor/.test(runs(first).at(-1)?.activity ?? ""), 240);
  const written = writes(), meetings = calls("summary,tasks,research,look").length, dir = path.join(e.data, "videolar", String(first)), voices = () => fs.readdirSync(dir).filter((f) => f.endsWith(".wav") && f.startsWith("ses-")).map((f) => `${f}${fs.statSync(path.join(dir, f)).mtimeMs}`).sort(), before = voices();
  await go(`/videolar/${first}/ekip`); await btn("Durdur").click(); await toast("Durduruluyor"); await until("durdu", () => status(first) === "durduruldu", 20);
  assert.equal(one("SELECT hold FROM videos WHERE id = ?", first).hold, null); assert.ok(runs(first).every((r) => r.ended_at)); assert.ok(!e.lines("bildirim.txt").some((l) => /üretilemedi/.test(l)));
  await btn("Sürdür").waitFor(); await go("/"); await page.locator("td .badge.durduruldu").waitFor(); await go("/ekip"); await page.getByText("Sizi bekleyenler").waitFor(); await go(`/videolar/${first}`); await btn("Reddet").waitFor();
  await btn("Sürdür").click(); await toast("kaldığı yerden sürecek"); await ready(first);
  assert.equal(calls("summary,tasks,research,look").length, meetings); assert.equal(writes() >= written, true); assert.ok(before.every((f) => voices().includes(f)), "hazır sesler yeniden okunmaz");
});
test("4. geçmiş taslak taslak okunur, tam metin açılır, her çağrı kayıtlıdır", async () => {
  const l = runs(first), claude = l.filter((r) => r.claude && r.agent !== "siz" && r.status === "bitti").length;
  const made = e.lines("cagrilar.jsonl").filter((x) => { const c = JSON.parse(x).claude; return c && !c.includes("parts"); }).length; assert.equal(claude, made, "kayıt, yapılan çağrı sayısına eşit");
  for (const a of ["planci", "metin", "dogruluk", "ses", "kurgu", "fotograf", "video", "denetci1", "denetci2", "izleyici", "olcum", "siz"]) assert.ok(l.some((r) => r.agent === a), a);
  await go(`/videolar/${first}`); await page.getByRole("link", { name: /^Ekip geçmişi \(\d+ iş\)$/ }).click(); await page.waitForURL(/\/ekip$/);
  const row = (await turn("1. taslak")).locator("li", { hasText: "Metni yazıyor" }); await row.locator("summary").first().click(); await row.getByText("1. Ahtapotların tam üç kalbi var.").waitFor();
  await row.getByText("Tam metni göster").click(); await row.getByText("senaristisin").waitFor(); const look1 = page.locator(".turn li", { hasText: "Araştırıyor: Kaç kalbi var?" }); await look1.locator("summary").first().click(); await look1.getByText("Tam metni göster").click(); await look1.getByText("Web'de arıyor: ahtapot kalbi").waitFor(); await (await turn("2. taslak")).locator(".mine", { hasText: "Üretimi durdurdunuz" }).waitFor();
  await page.locator(".parts li", { hasText: "Geçişler çok sert olsun" }).getByText("Uygulandı").waitFor();
  await look("ekip-gecmis");
});
test("5. hazır videoda bir iş yeniden yaptırılınca yalnız o agent çalışır; eski geçmiş durur", async () => {
  const old = runs(first).length, written = writes(), before = get(first);
  await go(`/videolar/${first}/ekip`); assert.equal(await card("1. denetçi").getByText("Not yaz").count(), 0, "video hazırken denetçiye not yazılmaz");
  const row = (await turn("1. taslak")).locator("li", { hasText: "Okuyan sesi ve okunuşu seçiyor" }); await row.locator("summary").first().click(); await row.getByText("Bu işi yeniden yaptır").click(); await row.getByRole("button", { name: "Yeniden yaptır ve üret" }).click(); await toast("yeniden üretiliyor");
  await until("başladı", () => status(first) !== "onay_bekliyor", 20); await ready(first);
  const fresh = runs(first).slice(old); assert.ok(fresh.every((r) => r.round === 1)); assert.deepEqual([...new Set(fresh.filter((r) => r.claude && ["fotograf", "video", "metin", "ses", "kurgu"].includes(r.agent)).map((r) => r.agent))], ["ses"]); assert.equal(writes(), written);
  assert.equal(get(first).script.scenes[0].narration, before.script.scenes[0].narration); assert.ok(get(first).script.scenes[0].say.take > (before.script.scenes[0].say.take ?? 0));
  await page.reload(); await page.getByRole("heading", { name: "1. değişiklik, 1. taslak" }).waitFor(); await page.getByText("3. taslak", { exact: true }).first().waitFor();
});
test("6. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors, []));
