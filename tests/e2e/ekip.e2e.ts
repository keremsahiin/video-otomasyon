import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ekip } from "./ekip";
import { inspect } from "./gorunum";

// Tam ekip uçtan uca: toplantı, kağıt üstü inceleme, kurgular, yorumların sahiplerine gitmesi, değişiklik isteği ve ayar.
const e = await ekip("ekip"), { page, one, until, toast, go, btn, calls, writes, get, order, ready } = e;
test.after(() => e.close());
let first = 0;

test("1. video üç taslaktan geçer, her yorum sahibine gider, ses ve geçişler ekibin kararıdır", async () => {
  first = await order("Ahtapot kalpleri");
  await go("/"); await page.getByText(/^2\. taslak: /).first().waitFor({ timeout: 180_000 }); await page.locator(".steps[aria-label$='/ 8']").first().waitFor();
  await ready(first);
  const v = get(first), t = v.team;
  assert.equal(calls("view,proposals,risks").length, 8); assert.equal(calls("summary,tasks,research,look").length, 1);
  assert.deepEqual(t.drafts.map((d: any) => [d.no, d.kind]), [[1, "kagit"], [2, "kurgu"], [3, "kurgu"]]); assert.equal(t.best, 3); assert.deepEqual(t.todo, []); assert.equal(v.repaired, 1);
  // Kağıt üstünde iki denetçi ve izleyici; her kurguda yine üçü.
  assert.deepEqual([...new Set(t.drafts[0].notes.map((n: any) => `${n.by}>${n.to}`))].sort(), ["denetci1>kurgu", "denetci1>metin", "denetci2>kurgu", "denetci2>metin", "izleyici>video"]);
  assert.ok(t.drafts[0].notes.every((n: any) => n.done)); assert.ok(t.drafts[1].notes.every((n: any) => n.done)); assert.ok(t.drafts[2].notes.every((n: any) => n.done === undefined));
  assert.equal(calls("requirements,notes").length, 4);
  const [a, b] = v.script.scenes;
  assert.match(b.narration, /Düzeltilmiş 1/); assert.equal(v.script.voice, "M5", "izleyicinin sesle ilgili yorumu yönetmene gitti"); assert.equal(v.script.music, "epik");
  assert.equal(a.say.text, "Ahtapotların tam üç kalbi var...", "noktalama değişebilir"); assert.equal(a.say.speed, 0.95); assert.equal(b.say.text, b.narration, "kelime ekleyen okunuş kabul edilmez");
  assert.equal(a.cut.enter, "perde"); assert.equal(v.title, "Ekip başlığı");
  const dir = path.join(e.data, "videolar", String(first));
  // Fotoğrafçı ve videocu aynı çekimler için ayrı ayrı bakar, kendi görev notunu görür.
  const looks = calls("picks"); assert.ok(looks.some((c) => c.prompt.includes("size verilen iş: fotograf görevi")) && looks.some((c) => c.prompt.includes("size verilen iş: video görevi")));
  assert.match(fs.readFileSync(path.join(dir, "kunye.json"), "utf8"), /Pexels/); assert.ok(!v.notes.some((n: string) => /görseli alınamadı|düz zemin/.test(n)), v.notes.join("; "));
  assert.equal(calls("changes").length, 1, "izleyicinin görüntü yorumu videocuya gitti");
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.startsWith("ilk-") || /\.\d\.wav$/.test(f)), []); assert.ok(fs.statSync(path.join(dir, v.file)).size > 100_000);
});
test("2. onay ekranında ekibin çalışması okunur", async () => {
  await go(`/onay?v=${first}`);
  await page.getByText("Ekip çalışması (3 taslak,").click();
  const box = page.locator(".crew"); await box.getByText("1. taslak: kağıt üstünde").waitFor(); await box.getByText("Size gelen hâli").waitFor(); assert.equal(await box.getByText("İkinci cümle sönük", { exact: true }).first().isVisible(), false, "yorumlar kapalı başlar"); await box.getByText("1. taslak: kağıt üstünde").click();
  await box.getByText("1. denetçi → Metin yazarı, sahne 2 (yapıldı)").waitFor(); assert.equal(await box.getByText("İzleyici puanı 7/10, eksik yok, 1 yorum").count(), 2);
  await box.getByText("Görev dağılımı").click(); await box.getByText("kurgu görevi").waitFor();
  for (const [scheme, width] of [["light", 1280], ["dark", 1280], ["light", 390], ["dark", 390]] as const) {
    await page.emulateMedia({ colorScheme: scheme }); await page.setViewportSize({ width, height: 1000 }); await page.waitForTimeout(150);
    assert.deepEqual(await inspect(page), [], `${scheme} ${width}`);
    if (process.env.E2E_RESIM) await page.screenshot({ path: path.join(process.env.E2E_RESIM, `ekip-${scheme}-${width}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: "light" }); await page.setViewportSize({ width: 1280, height: 1000 });
});
test("3. değişiklik isteği yalnız işin sahibine gider; metin, görüntü ve toplantı yenilenmez", async () => {
  const before = get(first), meetings = calls("summary,tasks,research,look").length, written = writes(), paper = calls("notes").length;
  await go(`/onay?v=${first}`); await page.getByLabel("Şunu değiştir").fill("İkinci cümleyi daha yavaş oku"); await btn("Değiştir ve yeniden üret").click(); await toast("Değişiklik alındı");
  await until("başladı", () => one("SELECT status FROM videos WHERE id = ?", first).status !== "onay_bekliyor", 20); await ready(first);
  const v = get(first);
  assert.deepEqual(v.team.drafts.map((d: any) => d.kind), ["istek", "kurgu"]); assert.equal(v.team.drafts[0].notes[0].by, "siz"); assert.equal(v.team.drafts[0].notes[0].done, true); assert.equal(v.repaired, 0); assert.equal(v.team.changing, false);
  assert.equal(calls("summary,tasks,research,look").length, meetings); assert.equal(calls("notes").length, paper + 1, "kağıt üstü inceleme yinelenmez"); assert.equal(writes(), written);
  assert.deepEqual(v.script.scenes.map((s: any) => s.narration), before.script.scenes.map((s: any) => s.narration)); assert.ok(v.script.scenes[1].say.take >= 1); assert.deepEqual(v.script.scenes[0], before.script.scenes[0]);
});
test("3b. yalnız renk isteyen değişiklik kimseye iş çıkarmaz, renk uygulanır", async () => {
  const before = get(first);
  await go(`/onay?v=${first}`); await page.getByLabel("Şunu değiştir").fill("Renkler neon yeşil olsun"); await btn("Değiştir ve yeniden üret").click(); await toast("Değişiklik alındı");
  await until("başladı", () => one("SELECT status FROM videos WHERE id = ?", first).status !== "onay_bekliyor", 20); await ready(first);
  const v = get(first); assert.match(v.palette, /39FF14/); assert.deepEqual(v.team.drafts.map((d: any) => [d.kind, d.notes.length]), [["istek", 0], ["kurgu", 1]]); assert.deepEqual(v.script, before.script);
  await go(`/onay?v=${first}`); await page.getByText("Ekip çalışması (1 taslak, 1 yorum)").waitFor();
});
test("4. ekip ayardan kapatılınca kısa yol çalışır", async () => {
  await go("/kanal"); assert.ok(await page.getByLabel("Tam ekip çalışsın").isChecked()); await page.getByLabel("Tam ekip çalışsın").uncheck(); await btn("Ayarları kaydet").click(); await toast("Ayarlar kaydedildi");
  await page.reload(); assert.equal(await page.getByLabel("Tam ekip çalışsın").isChecked(), false);
  const meetings = calls("summary,tasks,research,look").length, a = await order("Yunusun uykusu"); await ready(a);
  const v = get(a); assert.equal(v.team, null); assert.equal(v.script.voice, undefined); assert.equal(calls("summary,tasks,research,look").length, meetings);
  await go(`/onay?v=${a}`); assert.equal(await page.locator(".crew").count(), 0);
  await go("/kanal"); await page.getByLabel("Tam ekip çalışsın").check(); await btn("Ayarları kaydet").click(); await toast("Ayarlar kaydedildi"); assert.equal(one("SELECT team FROM channels").team, 1);
});
test("5. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors, []));
