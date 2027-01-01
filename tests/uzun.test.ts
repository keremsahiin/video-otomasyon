/** Uzun istek: sınır yok, şart düşmez, hazır metin değişmez, süre istekten gelir. */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "otomasyon-uzun-birim-"));
process.env.OTOMASYON_KOK = tmp; process.env.OTOMASYON_VERI = path.join(tmp, "data");
const D = await import("../src/core/db");
const { addPart, exactSeconds, secondsWindow, seriesContext, strayTexts } = await import("../src/pipeline/plan");
const { givenProblems, pin, screenTexts } = await import("../src/pipeline/given");
const { scriptProblems } = await import("../src/pipeline/script");
test.after(() => fs.rmSync(tmp, { recursive: true }));

const usual = { min_seconds: 30, max_seconds: 60 };
const sc = (narration: string, visual: string, o = {}) => ({ narration, visual, headline: "", number_value: null, number_prefix: "", number_suffix: "", items: [], search_query: "x", image_prompt: "x", shots: [{ search: "sea", show: "sea" }], ...o }) as any;
const script = (scenes: any[], hook = "Açılış") => ({ title: "t", hook, scenes, description: "", hashtags: [], x_text: "", sources: [{ claim: "a", url: "b" }] }) as any;

test("istekteki süre aralığa çevrilir, söylenmeyen ayardan gelir", () => {
  assert.deepEqual(secondsWindow({ min_seconds: 30, max_seconds: 30 }, usual), { min_seconds: 27, max_seconds: 32 });
  assert.deepEqual(secondsWindow({ min_seconds: 20, max_seconds: 40 }, usual), { min_seconds: 20, max_seconds: 40 });
  assert.deepEqual(secondsWindow({ min_seconds: null, max_seconds: 20 }, usual), { min_seconds: 14, max_seconds: 20 });
  assert.deepEqual(secondsWindow({ min_seconds: 90, max_seconds: null }, usual), { min_seconds: 90, max_seconds: 117 });
  assert.deepEqual(secondsWindow({ min_seconds: 600, max_seconds: 600 }, usual), { min_seconds: 180, max_seconds: 180 });
  assert.deepEqual(secondsWindow({ min_seconds: null, max_seconds: null }, usual), { min_seconds: null, max_seconds: null });
  assert.deepEqual([[30, 30], [20, 40], [null, 30], [600, 600]].map(([min_seconds, max_seconds]) => exactSeconds({ min_seconds, max_seconds })), [30, null, null, null]);
  const id = D.createVideo(1, "x", { min_seconds: 27, max_seconds: 32 }), plain = D.createVideo(1, "y");
  assert.equal(D.profile(D.video(id)!).max_seconds, 32); assert.equal(D.profile(D.video(plain)!).max_seconds, 60);
});
test("hazır denen metin istekte geçmiyorsa yakalanır", () => {
  const src = "Seslendirme: “Stadyumlarda 6,81 milyon seyirci!”\nEkran yazısı: +%730 ARTIŞ";
  assert.deepEqual(strayTexts([{ narration: "Stadyumlarda 6,81 milyon seyirci!", texts: ["+%730 ARTIŞ"], visual: "" }], src), []);
  assert.deepEqual(strayTexts([{ narration: "Stadyumlarda 7 milyon seyirci!", texts: ["+%730 ARTIŞ", "YENİ"], visual: "" }], src), ["Stadyumlarda 7 milyon seyirci!", "YENİ"]);
});
test("hazır metin senaryoya birebir döner; ekranda eksik kalan yazı ve sahne farkı bulunur", () => {
  const given = [
    { narration: "Ne kadar büyük?", texts: ["DÜNYAYI BİRLEŞTİREN TURNUVA"], visual: "" },
    { narration: "Stadyumlarda 6,81 milyon seyirci ve yüzde 99,7 doluluk!", texts: ["6,81 MİLYON SEYİRCİ", "%99,7 DOLULUK"], visual: "" },
    { narration: "Yüzde 730 arttı.", texts: ["+%730 ARTIŞ"], visual: "" },
  ];
  const list = { headline: "", items: [{ label: "SEYİRCİ", display: "6,81 MİLYON", value: null }, { label: "DOLULUK", display: "%99,7", value: null }] };
  const good = pin(script([sc("Çok mu büyük?", "foto"), sc("Başka cümle.", "liste", list), sc("Arttı.", "buyuk_sayi", { number_value: 730, number_prefix: "+%", headline: "ARTIŞ" })]), given);
  assert.equal(good.hook, "DÜNYAYI BİRLEŞTİREN TURNUVA"); assert.deepEqual(good.scenes.map((s) => s.narration), given.map((g) => g.narration));
  assert.deepEqual(givenProblems(good, given), []);
  assert.deepEqual(screenTexts(sc("", "buyuk_sayi", { number_value: 6.81, number_suffix: " MİLYON", headline: "SEYİRCİ" }), 1, ""), [" 6,81  MİLYON SEYİRCİ"]);
  // Kelimeler tamam ama ekranda "6 MİLYAR KİŞİ YAKLAŞIK" diye okunuyor.
  const one = [{ narration: "", texts: ["YAKLAŞIK 6 MİLYAR KİŞİ"], visual: "" }], big = sc("x", "buyuk_sayi", { number_value: 6, number_suffix: " MİLYAR KİŞİ", headline: "YAKLAŞIK" });
  assert.equal(givenProblems(script([sc("a", "foto"), big]), [{ narration: "", texts: [], visual: "" }, ...one]).length, 1);
  assert.equal(givenProblems(script([sc("a", "foto"), sc("x", "vurgu", { headline: "YAKLAŞIK 6 MİLYAR KİŞİ" })]), [{ narration: "", texts: [], visual: "" }, ...one]).length, 0);
  const bad = pin(script([good.scenes[0], sc("x", "foto", { headline: "6,81 MİLYON SEYİRCİ" }), good.scenes[2]]), given);
  assert.deepEqual(givenProblems(bad, given), ['Hazır metin: 2. sahnede "%99,7 DOLULUK" yazısı ekranda eksik, farklı veya sırası bozuk.']);
  assert.match(givenProblems(script(good.scenes.slice(1)), given)[0], /istekte 3 sahne var, senaryoda 2/);
  // Metnin tamamı hazırsa kelime sayısı kusur sayılmaz; hazır metin yoksa sayılır.
  assert.deepEqual(scriptProblems(good, usual, ["foto", "grafik"], given), []);
  assert.match(scriptProblems(good, usual, ["foto", "grafik"])[0], /Toplam metin/);
});
test("uzun devam isteği listede kısalır, senariste kısalmadan gider; şart sınırı yok", () => {
  const wish = `Uzun istek. ${"ayrıntı ".repeat(20_000)}SON`, s = D.createSeries(1, "Seri", "", "hazir");
  D.updateSeries(s, { requirements: Array.from({ length: 60 }, (_, i) => `Şart ${i}`) });
  const v = D.video(addPart(D.series(s)!, wish))!;
  assert.ok(v.topic.length < 160); assert.equal(v.wish, wish); assert.equal(v.requirements.length, 61); assert.ok(seriesContext(v).includes(wish));
});
