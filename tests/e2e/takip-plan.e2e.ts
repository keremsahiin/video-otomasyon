import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ekip } from "./ekip";

// Plan onayı ve videoların ayrı geçmişi.
const e = await ekip("takip-plan"), { page, db, until, toast, alert, go, btn, calls, order, look, turn, runs, status } = e;
test.after(() => e.close());
let second = 0;

test("1. plan onayı açıkken üretim toplantıdan sonra bekler; plan yinelenir, düzeltilir, onaylanır", async () => {
  await go("/kanal"); const box = page.getByLabel("Toplantıdan sonra planı bana sor"); assert.equal(await box.isChecked(), false); await box.check(); await btn("Ayarları kaydet").click(); await toast("Ayarlar kaydedildi");
  const meetings = calls("summary,tasks,research,look").length; second = await order("Denizatı"); await until("plan", () => status(second) === "plan_bekliyor", 60);
  await until("bildirim", () => e.lines("bildirim.txt").some((l) => l.startsWith("Ekip planı onayını bekliyor|")), 10);
  await go("/"); await page.getByRole("link", { name: "Planı oku" }).waitFor(); assert.equal(await page.getByRole("link", { name: "Ekip 1" }).count(), 1); await go("/ekip"); await page.getByRole("link", { name: "Planı oku" }).click(); await page.getByText("Yapım planı").waitFor(); await look("ekip-plan");
  await btn("Toplantıyı yinele").click(); await alert("Planda neyin değişmesini istediğinizi yazın."); await page.getByLabel("Planı beğenmediniz mi?").fill("Daha neşeli olsun"); await btn("Toplantıyı yinele").click(); await toast("yeniden toplanıyor");
  await until("ikinci toplantı", () => calls("summary,tasks,research,look").length === meetings + 2 && status(second) === "plan_bekliyor", 60); assert.ok(calls("summary,tasks,research,look").at(-1)!.prompt.includes("Daha neşeli olsun"));
  await page.reload(); await page.getByLabel("Video nasıl olacak?").fill(""); await btn("Planı onayla").click(); await alert("Planın özeti boş olamaz."); await page.getByLabel("Video nasıl olacak?").fill("Denizatının babalığı"); await page.getByRole("textbox", { name: "Metin yazarı", exact: true }).fill("Kısa cümle kur"); await btn("Planı onayla").click(); await toast("Plan onaylandı");
  const asked = await until("metin", () => e.lines("cagrilar.jsonl").map((x) => JSON.parse(x)).find((c) => c.claude?.includes("hook") && c.prompt.includes("Denizatının babalığı")), 60); assert.ok(asked.prompt.includes("Kısa cümle kur"));
  await go(`/videolar/${second}`); await btn("Durdur").click(); await until("durdu", () => status(second) === "durduruldu", 30); await btn("Reddet").click(); await page.waitForTimeout(450); await btn("Eminim, reddet").click(); await toast("Video reddedildi.");
});
test("2. iki videonun geçmişi karışmaz; kayıtsız ve bilinmeyen adres düzgün yanıt verir", async () => {
  const first = Number(db.prepare("INSERT INTO videos (channel_id, topic_id, topic, title, status, script, created_at) SELECT 1, topic_id, 'Öteki', 'Öteki video', 'onay_bekliyor', script, created_at FROM videos WHERE id = ?").run(second).lastInsertRowid);
  db.prepare("INSERT INTO agent_notes (video_id, agent, text, at) VALUES (?, 'kurgu', 'Yalnız ötekinin notu', ?)").run(first, new Date().toISOString()); await go(`/videolar/${first}/ekip`); await page.getByText("Yalnız ötekinin notu").waitFor(); assert.equal(await page.getByText("Planı düzeltip onayladınız").count(), 0);
  assert.ok(runs(second).length); await go(`/videolar/${second}/ekip`); await (await turn("1. taslak")).getByText("Planı düzeltip onayladınız").waitFor(); assert.equal(await page.getByText("Yalnız ötekinin notu").count(), 0);
  const old = Number(db.prepare("INSERT INTO videos (channel_id, topic_id, topic, title, status, script, created_at) SELECT 1, topic_id, 'Eski', 'Eski video', 'onay_bekliyor', script, created_at FROM videos WHERE id = ?").run(first).lastInsertRowid);
  await go(`/videolar/${old}/ekip`); await page.getByText("kaydedilmeye başlamadan önce üretildi").waitFor(); db.prepare("DELETE FROM videos WHERE id = ?").run(old);
  assert.equal((await fetch(`${e.BASE}/videolar/99999/ekip`)).status, 404); assert.equal((await fetch(`${e.BASE}/api/is/99999`)).status, 404); assert.equal((await fetch(`${e.BASE}/api/mac`, { method: "POST" })).status, 403);
  await until("uyanık tutma", () => e.lines("uyanik.txt").some((l) => /^-i -w \d+$/.test(l)), 5);
});
test("3. toplantı sırasında durdurulan video sıradakini bekletmez, sürdürülünce toplantıdan başlar", async () => {
  const f = path.join(e.dir, "claude-bekle"); fs.writeFileSync(f, "view,proposals,risks"); const a = await order("Mercan"); await until("toplantı", () => runs(a).filter((r) => r.status === "calisiyor").length === 8, 30);
  await go(`/videolar/${a}/ekip`); await btn("Durdur").click(); await toast("Durduruluyor"); await until("durdu", () => status(a) === "durduruldu", 15);
  assert.equal(runs(a).filter((r) => r.agent !== "siz" && r.status === "durduruldu").length, 8, "sekizi birden kesilir"); fs.rmSync(f); const b = await order("Yunus"); await until("sıradaki", () => status(b) === "plan_bekliyor", 60);
  assert.equal(status(a), "durduruldu"); await go(`/videolar/${a}/ekip`); await btn("Sürdür").click(); await until("plan", () => status(a) === "plan_bekliyor", 60);
});
test("4. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors.filter((x) => !/404/.test(x)), []));
