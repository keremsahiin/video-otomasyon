import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { setup } from "./setup";

const e = await setup("codex");
const { page, one, until, toast, alert, db, BASE, context } = e;
test.after(() => e.close());
const go = (p: string) => page.goto(BASE + p);
const btn = (n: string) => page.getByRole("button", { name: n, exact: true });
const flag = (n: string, v: string | null) => { const f = path.join(e.dir, `codex-${n}`); if (v === null) fs.rmSync(f, { force: true }); else fs.writeFileSync(f, v); };
const drawn = () => e.lines("codex.jsonl").map((l) => JSON.parse(l)).filter((c) => c.ciz).map((c) => c.ciz as string);
const last = () => one("SELECT * FROM videos ORDER BY id DESC LIMIT 1");
const ask = async (t: string) => { const before = last()?.id ?? 0; await go("/"); await page.getByLabel("Ne üretelim?").fill(t); await btn("Üret").click(); await toast("İstek alındı"); return () => { const v = last(); return v?.id > before ? v : null; }; };

test("giriş yokken panel bunu söyler, giriş sekmesi açılır ve durum kendiliğinden güncellenir", async () => {
  fs.rmSync(path.join(e.dir, "codex/auth.json"));
  await go("/kanal"); await page.getByText("Yapay zeka sahnesi (Codex girişi bekliyor)").waitFor();
  await go("/baglantilar"); await page.getByText("bağlı değil", { exact: true }).waitFor();
  await btn("Codex'i dene").click(); await alert("Codex girişi yok.");
  flag("giris", "olmadi"); await btn("Codex'e gir").click(); await page.getByText("Giriş tamamlanmadı: kod reddedildi. Yeni kod alın.").waitFor(); flag("giris", null);
  await context.route("https://auth.openai.com/**", (r) => r.fulfill({ body: "giriş sayfası" }));
  await btn("Yeni kod al").click(); await toast("Giriş kodu hazır."); await page.getByText("ABCD-1234", { exact: true }).waitFor();
  const [tab] = await Promise.all([context.waitForEvent("page"), page.getByRole("link", { name: "Giriş sayfasını aç" }).click()]);
  await tab.waitForURL("https://auth.openai.com/deneme"); await tab.close(); await page.bringToFront();
  await page.getByText("bağlı, ChatGPT Plus").waitFor();
  await page.getByText("5 saatlik hak: %4 kullanıldı").waitFor(); await page.getByText("Haftalık hak: %6 kullanıldı").waitFor();
  assert.equal(await btn("Codex'e gir").count() + await btn("Yeni kod al").count(), 0); assert.equal(await page.getByText("ABCD-1234").count(), 0);
  assert.ok(!(await page.content()).includes("gizli@ornek"), "hesap e-postası sayfaya yazılmaz");
  await btn("Codex'i dene").click(); await toast("Codex bağlı. 5 saatlik hak: %4, Haftalık hak: %6 kullanıldı.");
  await go("/kanal"); await page.getByLabel("Yapay zeka sahnesi", { exact: true }).waitFor(); assert.equal(await page.getByText("girişi bekliyor").count(), 0);
});
test("giriş başlatılamazsa ve oturum düşmüşse nedeni görünür", async () => {
  flag("bozuk", "1"); await go("/baglantilar"); await btn("Codex'i dene").click(); await alert("Codex girişi geçersiz"); await btn("Codex'e gir").waitFor();
  for (const [f, why] of [["red", "port dolu"], ["sahte", "Codex beklenmeyen bir giriş adresi verdi"]]) { flag("giris", f); await btn("Codex'e gir").click(); await alert(`Codex girişi başlatılamadı: ${why}`); } flag("giris", null);
  flag("bozuk", null); await btn("Codex'i dene").click(); await toast("Codex bağlı.");
  flag("plan", "free"); await btn("Codex'i dene").click(); await page.getByText("Ücretsiz ChatGPT planında Codex görsel çizmiyor.").waitFor(); flag("plan", null); await btn("Codex'i dene").click(); await toast("Codex bağlı.");
});
test("koruma sınırı ve sahne sayısı kaydedilir, geçersiz değer reddedilir", async () => {
  const f = page.locator("form", { has: page.getByLabel("Koruma sınırı (%)") });
  assert.equal(await f.getByLabel("Koruma sınırı (%)").inputValue(), "80");
  for (const v of ["", "4", "101", "abc"]) { await f.getByLabel("Koruma sınırı (%)").fill(v); await f.getByRole("button").click(); await alert("Koruma sınırı 5 ile 100 arasında tam sayı olmalı."); }
  await f.getByLabel("Koruma sınırı (%)").fill("70"); await f.getByRole("button").click(); await toast("Codex, hakkın %70 kadarı dolunca duracak.");
  await go("/kanal");
  const n = page.getByLabel("En çok yapay zeka sahnesi"); assert.equal(await n.inputValue(), "6");
  for (const v of ["0", "13", ""]) { await n.fill(v); await btn("Ayarları kaydet").click(); await alert("Yapay zeka sahnesi sayısı 1 ile 12 arasında tam sayı olmalı."); }
  await n.fill("5"); await page.getByLabel("Görselleri üreten").selectOption({ label: "OpenAI API (ücretli)" }); await btn("Ayarları kaydet").click(); await toast("Ayarlar kaydedildi");
  assert.deepEqual({ ...one<Record<string, number>>("SELECT image_service i, ai_scenes n FROM channels") }, { i: 0, n: 5 });
  await page.getByText("Yapay zeka sahnesi (OpenAI anahtarı bekliyor)").waitFor();
  await page.getByLabel("Görselleri üreten").selectOption({ label: "Codex (ChatGPT üyeliğinizle)" }); await btn("Ayarları kaydet").click();
  await until("codex", () => one("SELECT image_service i FROM channels").i === -1);
});
test("katmanlı video: çizim yarıda kesilince biten görsel yeniden istenmez, bozuk nesne ve süzgeç videoyu durdurmaz", async () => {
  db.prepare("UPDATE channels SET min_seconds = 10, max_seconds = 25, styles = '[\"gorsel\"]'").run();
  flag("yavas", "1500"); e.startWorker();
  const made = await ask("KATMAN altın para");
  await until("ikinci tur çizim", () => drawn().length >= 4);
  await e.stopWorker("SIGKILL"); const before = drawn().length;
  const id = made()!.id, dir = path.join(e.data, "videolar", String(id));
  const stamp = (f: string) => fs.statSync(path.join(dir, f)).mtimeMs, kept = fs.readdirSync(dir).filter((f) => /^gorsel-.*\.json$/.test(f)).map((f) => [f, stamp(f)] as const);
  assert.ok(kept.length >= 1, "biten görsel hemen saklanır");
  flag("yavas", null); e.startWorker();
  await until("video", () => made()?.status === "onay_bekliyor");
  const v = made(), files = fs.readdirSync(dir), notes = JSON.parse(v.notes) as string[];
  const kinds = drawn().map((d) => d.match(/Picture: (.*)/)![1]);
  // 4 arka plan ve 2 nesne; kesilme anında bitmiş olanlar yeniden istenmez.
  assert.equal(new Set(kinds).size, 6, kinds.join(" | "));
  for (const [f, t] of kept) assert.equal(stamp(f), t, `${f} yeniden çizildi`);
  assert.equal(kinds.length - before, 6 - kept.length, kinds.join(" | "));
  assert.equal(files.filter((f) => /^gorsel-.*\.png$/.test(f)).length, 1, files.join());
  assert.equal(files.filter((f) => /^gorsel-.*\.jpg$/.test(f)).length, 3);
  assert.ok(!files.some((f) => /ham|alfa/.test(f)), files.join());
  assert.ok(notes.some((x) => /Sahne 2 öndeki nesne olmadan kuruldu \(nesne arka planından temiz ayrılmadı\)/.test(x)), notes.join());
  assert.ok(notes.some((x) => /Sahne 3 görseli alınamadı.*süzgecine/.test(x)), notes.join());
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "kunye.json"), "utf8")).aiImages, true);
  assert.equal(e.lines("cagrilar.jsonl").filter((l) => l.includes("api.openai.com")).length, 0, "ücretli servise istek gitmez");
  await go(`/videolar/${id}`); await page.getByText(/Sahne 2 öndeki nesne olmadan/).waitFor();
});
test("değişiklik istenince aynı görseller yeniden çizilmez", async () => {
  const n = drawn().length, id = last().id, file = path.join(e.data, "videolar", String(id), "video.mp4"), old = fs.statSync(file).mtimeMs;
  await go("/onay"); await page.getByLabel("Şunu değiştir").fill("Müziği kıs"); await btn("Değiştir ve yeniden üret").click();
  await until("yeniden", () => fs.statSync(file).mtimeMs > old && one("SELECT status s FROM videos WHERE id = ?", id).s === "onay_bekliyor");
  // Yalnız süzgece takılan görsel yeniden denenir.
  assert.equal(drawn().length, n + 1); assert.match(drawn().at(-1)!, /SUZGEC/);
});
test("hak sınırdaysa video Codex'siz üretilir ve onay ekranı nedenini söyler", async () => {
  flag("hak", "72"); const n = drawn().length;
  const made = await ask("KATMAN gümüş para");
  await until("video", () => made()?.status === "onay_bekliyor");
  assert.equal(drawn().length, n);
  assert.ok(JSON.parse(made().script).scenes.every((s: any) => s.visual !== "gorsel"));
  await go(`/onay?v=${made().id}`); await page.getByText(/Yapay zeka görseli kullanılmadı \(Codex: 5 saatlik hak %72 dolu, koruma sınırı %70\)/).first().waitFor();
});
test("sayfalarda konsol hatası yok", () => assert.deepEqual(e.errors.filter((x) => !/auth\.openai\.com/.test(x)), []));
