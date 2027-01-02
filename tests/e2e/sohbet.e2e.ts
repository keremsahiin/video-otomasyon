import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ekip } from "./ekip";

// Fikir alışverişi: iş ortasında soru, itiraz ve sonucu, kullanıcının sohbete katılması, deneyim.
const e = await ekip("sohbet"), { page, db, one, until, toast, alert, go, btn, order, ready, look, get, runs, status } = e;
test.after(() => e.close());
const hold = (...keys: string[]) => { const f = path.join(e.dir, "claude-bekle"); if (keys.length) fs.writeFileSync(f, keys.join("\n")); else fs.rmSync(f, { force: true }); };
const talk = (id: number) => db.prepare("SELECT * FROM agent_messages WHERE video_id = ? ORDER BY id").all(id) as any[], room = page.locator("#sohbet");
const write = async (text: string, to = "") => { await page.getByLabel("Ekibe yazın").fill(text); await page.getByLabel("Kime").selectOption(to); await room.getByRole("button", { name: "Gönder" }).click(); await toast("Sözünüz ekibe iletildi."); };
const bubble = (text: string) => room.locator("li", { has: page.locator(".text", { hasText: text }) });
const all = () => e.lines("cagrilar.jsonl").map((l) => JSON.parse(l));
let first = 0, second = 0;

test("1. bütün yerler doluyken sorulan soru yine cevaplanır; üçüncü soru geri çevrilir", async () => {
  hold("~hook"); first = await order("SORU ahtapot"); await until("yazar bekliyor", () => runs(first).some((r) => r.agent === "metin" && r.task === "Metni yazıyor" && r.status === "calisiyor"), 60);
  hold("~hook", "view,proposals,risks"); second = await order("İTİRAZ yunus"); await until("yerler dolu", () => runs(second).filter((r) => r.status === "calisiyor").length === 7 && runs(second).some((r) => r.status === "sirada"), 30);
  hold("view,proposals,risks"); await until("cevaplar", () => talk(first).filter((m) => m.by_agent === "izleyici" && m.to_agent === "metin" && m.kind === "cevap").length === 2, 30);
  const asked = talk(first).filter((m) => m.by_agent === "metin" && m.kind === "soru"); assert.deepEqual(asked.map((m) => m.text), ["Hangi çekim var?", "Peki gece çekimi?"]); assert.deepEqual(talk(first).filter((m) => m.kind === "cevap" && m.to_agent === "metin").map((m) => m.reply_to), asked.map((m) => m.id));
  const w = await until("metin", () => all().find((c) => c.claude?.includes("hook") && c.prompt.includes("SORU")), 20); assert.equal(w.prompt.match(/CEVAP: Ece cevabı: stokta var|CEVAP: izleyici cevabı: stokta var/g)?.length, 2); assert.match(w.prompt, /CEVAP: Bu işte soru hakkın bitti/);
});
test("2. üretim sürerken sohbete yazılır: ilgili kişi cevap verir, değişiklik işine eklenir", async () => {
  hold("view,proposals,risks", "replies,changes", "requirements,notes"); await go(`/videolar/${first}/ekip`); await room.getByText("Hangi çekim var?").first().waitFor();
  await room.getByRole("button", { name: "Gönder" }).click(); await alert("Mesajınızı yazın."); await write("Müzik nasıl olacak?"); await bubble("Müzik nasıl olacak?").getByText("Ekip cevap yazıyor…").waitFor();
  hold("requirements,notes"); await bubble("Duydum: Müzik nasıl olacak?").waitFor(); assert.equal(await room.getByRole("button", { name: /^Uygula/ }).count(), 0);
  await until("metin yazıldı", () => get(first).script, 60); await write("sahne 2 DEĞİŞSİN", "kurgu"); await until("not", () => one("SELECT count(*) n FROM agent_notes WHERE video_id = ?", first).n === 2, 20);
  assert.deepEqual(db.prepare("SELECT agent, scene, text FROM agent_notes WHERE video_id = ? ORDER BY id").all(first).map((x) => ({ ...x })), [{ agent: "ses", scene: 2, text: "sahne 2 DEĞİŞSİN" }, { agent: "izleyici", scene: 0, text: "izleyiciye" }]);
  assert.ok(talk(first).some((m) => m.by_agent === "kurgu" && m.to_agent === "siz"), "cevabı seçilen kişi verir"); await bubble("Duydum: sahne 2 DEĞİŞSİN").waitFor(); await look("ekip-sohbet"); hold(); await ready(first); assert.ok(get(first).requirements.includes("Değişiklik isteği: Sahne 2: sahne 2 DEĞİŞSİN"));
});
test("3. itirazın üç sonucu: vazgeçilen yorum uygulanmaz, ısrar ve orta yol uygulanır", async () => {
  await ready(second); const d = get(second).team.drafts, paper = d[0].notes.filter((n: any) => n.to === "metin"), ear = d[1].notes.find((n: any) => n.by === "izleyici" && n.to === "ses");
  assert.deepEqual(paper.map((n: any) => [n.by, n.settled, n.done]), [["denetci1", "vazgecti", false], ["denetci2", "israr", true]]); assert.deepEqual([ear.settled, ear.done], ["orta", true]);
  const fix = all().find((c) => c.claude?.includes("hook") && c.prompt.includes("İTİRAZ") && c.prompt.includes("İkinci cümle sönük")); assert.equal(fix.prompt.match(/İkinci cümle sönük\./g)?.length ?? fix.prompt.match(/İkinci cümle sönük(?! giderilsin)/g)?.length, 1, "vazgeçilen yorum metin yazarına gitmez");
  const says = talk(second).filter((m) => ["itiraz", "karar"].includes(m.kind) && m.by_agent !== "planci" && ["denetci1", "denetci2", "izleyici"].some((r) => [m.by_agent, m.to_agent].includes(r))); assert.equal(says.length, 6); for (const k of says.filter((m) => m.kind === "karar")) assert.equal(says.find((m) => m.id === k.reply_to).kind, "itiraz");
  await go(`/onay?v=${second}`); await page.getByText(/^Ekip çalışması \(/).click(); const box = page.locator(".crew"); await box.getByText("1. taslak: kağıt üstünde").click(); await box.getByText("Nilgün → Defne, sahne 2 (itirazla vazgeçildi)").waitFor();
});
test("4. hazır videoda değişiklik ancak düğmeyle başlar", async () => {
  await go(`/videolar/${first}/ekip`); const before = get(first); await write("sahne 1 DEĞİŞSİN"); const b = bubble("Duydum: sahne 1 DEĞİŞSİN"); await b.getByText("Ozan, sahne 1:").waitFor(); await page.waitForTimeout(5000); assert.equal(status(first), "onay_bekliyor");
  await look("ekip-oneri"); await b.getByRole("button", { name: "Uygula ve yeniden üret" }).click(); await toast("video yeniden üretiliyor"); await until("başladı", () => status(first) !== "onay_bekliyor", 20); await b.getByText("Uygulandı", { exact: true }).waitFor(); await ready(first);
  const v = get(first); assert.equal(v.script.scenes[1].narration, before.script.scenes[1].narration); assert.ok(v.script.scenes[0].say.take > (before.script.scenes[0].say.take ?? 0)); assert.equal(v.team.drafts[0].notes[0].issue, "sahne 1 DEĞİŞSİN");
});
test("5. hak dolunca cevap bekler, başka hata üç denemeden sonra yazılır", async () => {
  await go(`/videolar/${first}/ekip`); const kota = path.join(e.dir, "kota"); fs.writeFileSync(kota, ""); await write("KOTA nasıl?"); await bubble("KOTA nasıl?").getByText(/^Cevap gecikiyor: /).waitFor(); fs.rmSync(kota); db.exec("UPDATE agent_messages SET retry_at = NULL"); await bubble("Duydum: KOTA nasıl?").waitFor();
  await write("BOZUK soru"); await until("bırakıldı", () => { const m = talk(first).find((x) => x.text === "BOZUK soru"); if (!m.answered_at) db.prepare("UPDATE agent_messages SET retry_at = NULL WHERE id = ?").run(m.id); return m.answered_at; }, 40); await bubble("BOZUK soru").getByText(/^Cevap alınamadı: /).waitFor(); assert.equal(talk(first).find((x) => x.text === "BOZUK soru").attempts, 3);
});
test("6. onaylanan ve reddedilen videodan ders çıkar, sonraki videoda hatırlanır, silinince unutulur", async () => {
  db.exec("UPDATE channels SET platforms = '[\"youtube\"]'"); await go(`/onay?v=${first}`); await btn("Onayla ve planla").click(); await toast(/Onaylandı/); await until("ders", () => one("SELECT count(*) n FROM agent_lessons").n === 2, 40); assert.equal(one("SELECT learned FROM videos WHERE id = ?", first).learned, 1);
  const ask = all().find((c) => c.claude === "lessons"); assert.ok(ask.prompt.includes("sahne 1 DEĞİŞSİN"), "kullanıcının sözü derse kaynaktır");
  await go(`/videolar/${second}`); await btn("Reddet").click(); await page.waitForTimeout(450); await btn("Eminim, reddet").click(); await toast("Video reddedildi."); await until("ikinci ders", () => one("SELECT count(*) n FROM agent_lessons").n === 4, 40);
  assert.ok(talk(first).some((m) => m.kind === "ders" && m.by_agent === "kurgu")); await go("/ekip"); const box = page.getByRole("region", { name: "Deneyimler" }); await box.getByText("Açılış kısa olsun").first().waitFor(); await look("ekip-deneyim");
  const row = box.locator("li", { hasText: "Ders 2" }); await row.getByRole("button", { name: "Sil" }).click(); await page.waitForTimeout(450); await row.getByRole("button", { name: "Evet, sil" }).click(); await toast("Ders silindi"); await row.waitFor({ state: "detached" });
  hold("~hook"); const c = await order("Denizatı"); await until("yazar", () => runs(c).some((r) => r.task === "Metni yazıyor"), 60); const own = all().filter((x) => x.claude && x.sistem?.includes("dersler")); assert.ok(own.some((x) => x.kim === "metin" && x.sistem.includes("Açılış kısa olsun"))); assert.ok(own.some((x) => x.kim === "kurgu" && x.sistem.includes("Ders 1") && !x.sistem.includes("Ders 2")));
  await go(`/videolar/${c}/ekip`); await btn("Durdur").click(); await until("durdu", () => status(c) === "durduruldu", 20);
  hold("replies,changes"); await write("bunu DEĞİŞSİN"); await bubble("bunu DEĞİŞSİN").getByText("Ekip cevap yazıyor…").waitFor(); db.exec("UPDATE channels SET team = 0"); hold(); await bubble("Bunu işe ekleyemedim: Tam ekip kapalı").first().waitFor(); db.exec("UPDATE channels SET team = 1"); assert.equal(one("SELECT count(*) n FROM agent_notes WHERE video_id = ?", c).n, 0);
});
test("7. biten videoda ekip konuşur ama iş almaz", async () => {
  await go(`/videolar/${second}/ekip`); await write("sahne 1 DEĞİŞSİN"); await bubble("Duydum: sahne 1 DEĞİŞSİN").waitFor(); assert.equal(await room.getByRole("button", { name: /^Uygula/ }).count(), 0); assert.equal(one("SELECT count(*) n FROM agent_notes WHERE video_id = ?", second).n, 0); assert.equal(status(second), "reddedildi");
});
test("8. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors, []));
