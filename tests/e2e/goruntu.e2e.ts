import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { setup } from "./setup";

// İstekteki süre, saniyeler, renkler ve yapılamayacak şart; stok görüntü, özgün müzik ve efekt: gerçek panel, işçi, ses ve kurgu.
const e = await setup("goruntu");
const { page, one, until, toast, db, BASE } = e;
test.after(() => e.close());
const btn = (name: string) => page.getByRole("button", { name, exact: true });
const ready = (id: number) => until(`video ${id}`, () => one("SELECT status FROM videos WHERE id = ?", id).status === "onay_bekliyor", 200);
const calls = () => e.lines("cagrilar.jsonl").map((l) => JSON.parse(l));
const probe = (f: string) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", f], { encoding: "utf8" }));
const WISH = `Ahtapot videosu tam 12 saniye olsun.
Renkler siyah, beyaz ve neon yeşil
SAHNE 1 (0-4. saniye)
Seslendirme: “Ahtapotların tam üç kalbi var.”
SAHNE 2 (4-8. saniye)
Seslendirme: “Yüzerken bu kalplerden biri duruyor.”
SAHNE 3 (8-12. saniye)
Seslendirme: “Kollarında milyonlarca sinir hücresi var.”
- Müzik olsun
- ANLAŞILMAZ şart
! Gerçek belgesel görüntüsü`;
db.prepare("UPDATE channels SET styles = '[\"grafik\",\"stok\",\"foto\"]'").run();

test("1. Pexels ve Pixabay anahtarları panelden girilir ve geri gösterilmez", async () => {
  await page.goto(`${BASE}/kanal`); await page.getByText("Pexels veya Pixabay anahtarı girilene kadar az bulunur").waitFor();
  await page.goto(`${BASE}/baglantilar`); await page.getByText("Pixabay tek başına yeter").waitFor();
  for (const [label, key] of [["Pexels API anahtarı", "px-deneme"], ["Pixabay API anahtarı", "pb-deneme"]]) {
    const form = page.locator("form", { has: page.getByLabel(label) });
    await form.locator("input:not([type=hidden])").first().fill(key); await form.getByRole("button").first().click(); await toast(/kaydedildi/i);
    await page.reload();
  }
  assert.match(fs.readFileSync(path.join(e.dir, ".env"), "utf8"), /PIXABAY_API_KEY=.*pb-deneme/);
  assert.ok(!(await page.content()).includes("pb-deneme"));
  await page.goto(`${BASE}/kanal`); await page.getByText("Telifsiz stok video ve fotoğraf").waitFor(); assert.equal(await page.getByText("girilene kadar az bulunur").count(), 0);
});
test("2. istenen süre, saniye ve renkler tutar; her sahnenin arkasında gerçek görüntü vardır", async () => {
  e.startWorker();
  await page.goto(BASE); await page.getByLabel("Ne üretelim?").fill(WISH); await btn("Üret").click(); await toast("İstek alındı");
  const v0 = await until("plan", () => one("SELECT * FROM videos ORDER BY id DESC LIMIT 1"), 30);
  assert.equal(v0.target_seconds, 12); assert.deepEqual(JSON.parse(v0.palette), { background: "#050607", accent: "#39FF14", number: "#39FF14", text: null, mute: true });
  // Yapılamayacak istek video bitmeden söylenir.
  await page.goto(`${BASE}/seri/${v0.series_id}`); const box = page.getByLabel("Yapılamayacak istekler"); await box.getByText("Gerçek belgesel görüntüsü").waitFor(); await box.getByText(/Telifli maç, yayın/).waitFor();
  await ready(v0.id);
  const v = one("SELECT * FROM videos WHERE id = ?", v0.id), dir = path.join(e.data, "videolar", String(v.id)), info = probe(path.join(dir, v.file));
  assert.ok(Math.abs(Number(info.format.duration) - 12) <= 0.2, `süre ${info.format.duration}`);
  const seen = calls().filter((c) => c.claude?.includes("defects")).at(-1)!;
  assert.match(seen.prompt, /Sahnelerin başladığı saniyeler: 0,0; 4,0; 8,0/); assert.match(seen.prompt, /özgün müzik/); assert.match(seen.prompt, /whoosh/); assert.match(seen.prompt, /zemin #050607, vurgu #39FF14/); assert.match(seen.prompt, /1080x1920 \(dikey\), saniyede 30 kare/);
  assert.ok(seen.resim >= 4);
  const credits = JSON.parse(fs.readFileSync(path.join(dir, "kunye.json"), "utf8")); assert.ok(credits.credits.some((c: string) => c === "Ada / Pexels")); assert.equal(credits.aiImages, false);
  assert.ok(!JSON.parse(v.notes).some((n: string) => n.includes("düz zemin")), v.notes);
  assert.deepEqual(fs.readdirSync(dir).filter((f) => /^(muzik|efekt|ham|ilk-)/.test(f)), []);
  // Gerçek ses: konuşma dışında da müzik duyulur, ses düzeyi yayın ölçüsündedir.
  const loud = execFileSync("sh", ["-c", `ffmpeg -hide_banner -i "${path.join(dir, v.file)}" -af ebur128 -f null - 2>&1 | grep "I:" | tail -1`], { encoding: "utf8" }); const lufs = Number(loud.match(/-?\d+\.\d/)![0]); assert.ok(lufs > -17 && lufs < -11, loud);
});
test("3. onay ekranı karşılanan, yapılamayan ve anlaşılamayan şartı ayırır; bunlar düzeltme başlatmaz", async () => {
  const v = one("SELECT * FROM videos ORDER BY id DESC LIMIT 1"); assert.equal(v.repaired, 0);
  assert.deepEqual(JSON.parse(v.review).requirements.map((r: any) => [r.ok, r.state ?? null]), [[true, null], [false, "belirsiz"], [false, "olamaz"]]);
  await page.goto(`${BASE}/onay?v=${v.id}`);
  await page.locator(".checks .cannot", { hasText: "Yapılamaz: Gerçek belgesel görüntüsü" }).waitFor(); await page.locator(".checks .unsure", { hasText: "Emin olunamadı: ANLAŞILMAZ şart" }).waitFor(); await page.locator(".checks .yes", { hasText: "Müzik olsun" }).waitFor();
  assert.equal(await page.locator(".queue a", { hasText: "Kontrol edin" }).count(), 0);
});
test("4. Pexels boş dönerse Pixabay, o da boşsa arşiv fotoğrafı kullanılır", async () => {
  db.prepare("UPDATE channels SET min_seconds = 8, max_seconds = 20, music_volume = 0").run();
  fs.writeFileSync(path.join(e.dir, "pexels-bos"), ""); fs.rmSync(path.join(e.data, "onbellek"), { recursive: true });
  const make = async (text: string) => { await page.goto(BASE); await page.getByLabel("Ne üretelim?").fill(text); await btn("Üret").click(); await toast("İstek alındı"); const v = await until("plan", () => one("SELECT * FROM videos WHERE topic LIKE ?", `${text}%`), 30); await ready(v.id); return fs.readFileSync(path.join(e.data, "videolar", String(v.id), "kunye.json"), "utf8"); };
  const a = await make("İkinci ahtapot"); assert.match(a, /Umut \/ Pixabay/); assert.doesNotMatch(a, /Pexels/);
  assert.match(calls().filter((c) => c.claude?.includes("defects")).at(-1)!.prompt, /Müzik: yok/);
  fs.writeFileSync(path.join(e.dir, "pixabay-bos"), ""); fs.rmSync(path.join(e.data, "onbellek"), { recursive: true });
  const b = await make("Üçüncü ahtapot"); assert.match(b, /Wikimedia Commons/); assert.doesNotMatch(b, /Pixabay/);
});
test("5. hiçbir sayfada tarayıcı hatası çıkmadı", () => assert.deepEqual(e.errors, []));
