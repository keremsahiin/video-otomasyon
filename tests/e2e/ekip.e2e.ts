import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { setup } from "./setup";
import { inspect } from "./gorunum";

// Tam ekip uçtan uca: toplantı, kağıt üstü inceleme, kurgular, yorumların sahiplerine gitmesi; gerçek panel, işçi, ses ve kurgu, taklit Claude.
const e = await setup("ekip", { team: true });
const { page, one, until, toast, db, BASE } = e;
test.after(() => e.close());
const go = (p: string) => page.goto(BASE + p);
const btn = (name: string) => page.getByRole("button", { name, exact: true });
const calls = (keys: string) => e.lines("cagrilar.jsonl").map((l) => JSON.parse(l)).filter((c) => c.claude?.split(",").sort().join() === keys.split(",").sort().join());
const writes = () => e.lines("cagrilar.jsonl").filter((l) => JSON.parse(l).claude?.includes("hook")).length;
const get = (id: number) => { const v = one("SELECT * FROM videos WHERE id = ?", id); return { ...v, script: JSON.parse(v.script), team: JSON.parse(v.team ?? "null"), notes: JSON.parse(v.notes), review: JSON.parse(v.review ?? "null") }; };
const order = async (text: string) => {
  await go(`/konu/${topicId}`); await page.getByLabel("Ne üretelim?").fill(text); await btn("Üret").click(); await toast("İstek alındı");
  return (await until("plan", () => one("SELECT id FROM videos WHERE topic LIKE ?", `%${text.split("\n")[0]}%`), 20)).id as number;
};
const ready = (id: number) => until(`video ${id}`, () => { const v = one("SELECT status, error FROM videos WHERE id = ?", id); assert.ok(v.status !== "hata", v.error); return v.status === "onay_bekliyor"; }, 300);
const cuts = (v: any) => v.team.drafts.filter((d: any) => d.kind === "kurgu");
db.prepare("INSERT INTO topics (channel_id, name) VALUES (1, 'Deniz')").run();
const topicId = one("SELECT max(id) i FROM topics").i as number;
db.prepare("UPDATE channels SET min_seconds = 8, max_seconds = 20, styles = '[\"grafik\",\"stok\"]'").run();
fs.writeFileSync(path.join(e.dir, ".env"), "PEXELS_API_KEY=pexels-test\n");
e.startWorker();
let first = 0;

test("1. video üç taslaktan geçer, her yorum sahibine gider, ses ve geçişler ekibin kararıdır", async () => {
  first = await order("Ahtapot kalpleri");
  await ready(first);
  const v = get(first), t = v.team;
  assert.equal(calls("view,proposals,risks").length, 8); assert.equal(calls("summary,tasks").length, 1);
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
  const box = page.locator(".crew"); await box.getByText("1. taslak: kağıt üstünde").waitFor(); await box.getByText("Size gelen hâli").waitFor();
  await box.getByText("1. denetçi → Metin yazarı, sahne 2 (yapıldı)").waitFor(); assert.equal(await box.getByText("İzleyici puanı 7/10.").count(), 2);
  await box.getByText("Görev dağılımı").click(); await box.getByText("kurgu görevi").waitFor();
  for (const [scheme, width] of [["light", 1280], ["dark", 1280], ["light", 390], ["dark", 390]] as const) {
    await page.emulateMedia({ colorScheme: scheme }); await page.setViewportSize({ width, height: 1000 }); await page.waitForTimeout(150);
    assert.deepEqual(await inspect(page), [], `${scheme} ${width}`);
    if (process.env.E2E_RESIM) await page.screenshot({ path: path.join(process.env.E2E_RESIM, `ekip-${scheme}-${width}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: "light" }); await page.setViewportSize({ width: 1280, height: 1000 });
});
test("3. değişiklik isteği yalnız işin sahibine gider; metin, görüntü ve toplantı yenilenmez", async () => {
  const before = get(first), meetings = calls("summary,tasks").length, written = writes(), paper = calls("notes").length;
  await go(`/onay?v=${first}`); await page.getByLabel("Şunu değiştir").fill("İkinci cümleyi daha yavaş oku"); await btn("Değiştir ve yeniden üret").click(); await toast("Değişiklik alındı");
  await until("başladı", () => one("SELECT status FROM videos WHERE id = ?", first).status !== "onay_bekliyor", 20); await ready(first);
  const v = get(first);
  assert.deepEqual(v.team.drafts.map((d: any) => d.kind), ["istek", "kurgu"]); assert.equal(v.team.drafts[0].notes[0].by, "siz"); assert.equal(v.team.drafts[0].notes[0].done, true); assert.equal(v.repaired, 0); assert.equal(v.team.changing, false);
  assert.equal(calls("summary,tasks").length, meetings); assert.equal(calls("notes").length, paper + 1, "kağıt üstü inceleme yinelenmez"); assert.equal(writes(), written);
  assert.deepEqual(v.script.scenes.map((s: any) => s.narration), before.script.scenes.map((s: any) => s.narration)); assert.ok(v.script.scenes[1].say.take >= 1); assert.deepEqual(v.script.scenes[0], before.script.scenes[0]);
});
test("4. düzeltme videoyu kötüleştirirse en iyi taslak gelir; eksik kalırsa dördüncü taslak yapılır", async () => {
  const a = await order("KOTU ahtapot\n- Kalp görünsün"); await ready(a);
  const v = get(a); assert.deepEqual(cuts(v).map((d: any) => d.missing), [1, 2, 2], "iki denetçinin aynı kusuru bir kez sayılır"); assert.equal(v.team.drafts.length, 4); assert.equal(v.team.best, 2); assert.match(v.script.scenes[1].narration, /Düzeltilmiş 1/);
  assert.ok(v.notes.some((n: string) => n.includes("en iyi hâli korundu")));
  assert.ok(cuts(v)[0].notes.every((n: any) => n.done !== true), "geri alınan düzeltme yapıldı görünmez"); assert.ok(cuts(v)[2].notes.every((n: any) => n.done === undefined));
  const b = await order("EKSİK ahtapot\n- Kalp görünsün"); await ready(b);
  const w = get(b); assert.equal(w.team.drafts.length, 4); assert.equal(w.team.best, 4); assert.ok(w.review.requirements.every((r: any) => r.ok));
});
test("5. kusur eşitse izleyicinin daha çok beğendiği taslak gelir", async () => {
  const a = await order("BERABER ahtapot\n- Kalp görünsün"); await ready(a);
  const v = get(a); assert.equal(v.team.drafts.length, 4); assert.deepEqual(cuts(v).map((d: any) => [d.score, d.missing]), [[7, 1], [5, 1], [5, 1]]); assert.equal(v.team.best, 2);
});
test("6. Claude hakkı incelemede dolarsa video bekler, kaldığı yerden sürer; yarıda kesilen üretim toplantıyı yinelemez", async () => {
  const meetings = calls("summary,tasks").length;
  fs.writeFileSync(path.join(e.dir, "kota"), "");
  const a = await order("Mürekkep balığı");
  await until("kağıt", () => JSON.parse(one("SELECT team FROM videos WHERE id = ?", a).team ?? "null")?.drafts.length === 1, 120);
  await e.stopWorker("SIGKILL"); e.startWorker();
  await until("bekliyor", () => /kullanım sınırı/.test(one("SELECT error FROM videos WHERE id = ?", a).error ?? ""), 200);
  assert.equal(get(a).team.drafts.length, 1, "izlenmeyen kurgu taslak sayılmaz");
  fs.rmSync(path.join(e.dir, "kota")); await go(`/onay?v=${a}`); await go(`/videolar/${a}`); await btn("Şimdi dene").click(); await toast("yeniden sıraya");
  await ready(a); assert.equal(get(a).team.drafts.length, 3); assert.equal(calls("summary,tasks").length, meetings + 1);
});
test("7. ekip ayardan kapatılınca kısa yol çalışır", async () => {
  await go("/kanal"); assert.ok(await page.getByLabel("Tam ekip çalışsın").isChecked()); await page.getByLabel("Tam ekip çalışsın").uncheck(); await btn("Ayarları kaydet").click(); await toast("Ayarlar kaydedildi");
  await page.reload(); assert.equal(await page.getByLabel("Tam ekip çalışsın").isChecked(), false);
  const meetings = calls("summary,tasks").length, a = await order("Yunusun uykusu"); await ready(a);
  const v = get(a); assert.equal(v.team, null); assert.equal(v.script.voice, undefined); assert.equal(calls("summary,tasks").length, meetings);
  await go(`/onay?v=${a}`); assert.equal(await page.locator(".crew").count(), 0);
  await go("/kanal"); await page.getByLabel("Tam ekip çalışsın").check(); await btn("Ayarları kaydet").click(); await toast("Ayarlar kaydedildi"); assert.equal(one("SELECT team FROM channels").team, 1);
});
test("8. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors, []));
