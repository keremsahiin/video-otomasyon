/** Zaman planı, sayaç, çekim dağıtımı ve istekteki renkler. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "otomasyon-goruntu-birim-"));
process.env.OTOMASYON_KOK = tmp; process.env.OTOMASYON_VERI = path.join(tmp, "data"); process.env.OTOMASYON_GIZLI = path.join(tmp, ".env");
const { FPS, MAX_PACE, drift, paceFor, schedule, shotCount, splitShots } = await import("../src/core/timing");
const { footFor, shrink, textHeight } = await import("../src/core/wrap");
const { countUp, numberWords } = await import("../src/core/count");
const { arrange } = await import("../src/pipeline/footage");
const { checkVideo } = await import("../src/pipeline/quality");
const { timesOf } = await import("../src/pipeline/produce");
const { scriptProblems, wordRange } = await import("../src/pipeline/script");
const { contrast, surface } = await import("../remotion/look");
const { commonsVideos, pexelsPhotos, pexelsVideos, pixabayPhotos, pixabayVideos } = await import("../src/providers/stock");
const { setSecret } = await import("../src/core/secrets");
test.after(() => fs.rmSync(tmp, { recursive: true }));

test("tek süre istenince video tam o sürede biter, boşluk sahnelere dağılır", () => {
  const s = schedule([4, 5, 6], { total: 20 });
  assert.equal(s.total, 20 * FPS); assert.equal(s.over, 0);
  assert.equal(s.slots.reduce((n, x) => n + x.frames, 0), s.total);
  s.slots.forEach((x, i) => assert.equal(x.from, i ? s.slots[i - 1].from + s.slots[i - 1].frames : 0));
  const free = schedule([4, 5, 6]); assert.ok(free.total > 15 * FPS && free.total < 16.5 * FPS);
  assert.ok(schedule([10, 10], { total: 15 }).over > 0);
});
test("istenen saniyelerde görüntü değişir, uzun cümle taşar ama üst üste binmez", () => {
  const s = schedule([5, 3, 4], { starts: [0, 4, 9], total: 14 });
  assert.deepEqual(s.slots.map((x) => x.from), [0, 4 * FPS, 9 * FPS]); assert.equal(s.total, 14 * FPS);
  assert.ok(s.slots[1].voice >= 5 * FPS); assert.ok(s.lag > FPS);
  // Ses, görüntüden bir saniyeden çok geri kalmasın diye hızlanır.
  const p = paceFor([5, 3, 4], { starts: [0, 4, 9], total: 14 }); assert.ok(p > 1 && p < MAX_PACE);
  const t = schedule([5 / p, 3 / p, 4 / p], { starts: [0, 4, 9], total: 14 }); assert.ok(t.lag <= FPS && !t.over);
  assert.equal(paceFor([40, 40], { total: 30 }), MAX_PACE);
});
test("sahne saniyeleri yalnız hepsi sırayla yazıldıysa kullanılır", () => {
  const g = (...l: [number | null, number | null][]) => l.map(([start, end]) => ({ narration: "a", texts: [], visual: "", start, end }));
  assert.deepEqual(timesOf({ given: g([0, 4], [4, 10]), target_seconds: null }), { starts: [0, 4], total: 10 });
  assert.deepEqual(timesOf({ given: g([0, 4], [null, null]), target_seconds: 30 }), { starts: null, total: 30 });
  assert.deepEqual(timesOf({ given: g([0, 4], [3, 2], [2, 9]), target_seconds: 30 }), { starts: null, total: 30 });
  assert.deepEqual(timesOf({ given: [], target_seconds: null }), { starts: null, total: null });
});
test("sayaç sayıyı sayar; yıl, tarih, skor ve çok sayılı yazı olduğu gibi kalır", () => {
  assert.equal(countUp("6,81 MİLYON", 0.5), "3,41 MİLYON"); assert.equal(countUp("6,81 MİLYON", 1), "6,81 MİLYON");
  assert.equal(countUp("%99,7", 0), "%0,0"); assert.equal(countUp("1.250.000 kişi", 0.5), "625.000 kişi"); assert.equal(countUp("+%730 ARTIŞ", 0), "+%0 ARTIŞ");
  for (const x of ["1453", "29 Mayıs", "3-1", "2026'da 48 takım", "Kalp", "F16", "4K", "1.05.2026"]) assert.equal(countUp(x, 0.4), x);
});
test("rakam ve hemen ardındaki ölçü birlikte vurgulanır", () => {
  assert.deepEqual(numberWords("YAKLAŞIK 6 MİLYAR KİŞİ".split(" ")), [false, true, true, false]); assert.deepEqual(numberWords("+%730 VİDEO ARTIŞI".split(" ")), [true, false, false]); assert.deepEqual(numberWords(["Kalp"]), [false]);
});
test("uzun sahnede görüntü değişir; kısa klip kendi payından uzun sürmez", () => {
  assert.deepEqual([2, 3.5, 5.2, 8, 20].map((s) => shotCount(s * FPS)), [1, 1, 2, 3, 4]);
  assert.equal(splitShots(100, 3).reduce((n, x) => n + x.frames, 0), 100);
  const film = (seconds: number, id: string) => ({ file: `${id}.mp4`, kind: "video" as const, id, focus: [50, 50] as [number, number], width: 1080, height: 1920, seconds, query: "", credit: "a" });
  assert.deepEqual(arrange(180, 2, [film(7, "a")]).map((c) => [c.frames, c.skip, c.close]), [[90, 0, false], [90, 90, true]], "uzun klip kaldığı yerden, yakın planla sürer");
  const short = arrange(180, 2, [film(3.5, "a")]); assert.deepEqual(short.map((c) => [c.from, c.frames, c.skip]), [[0, 90, 0], [90, 90, 0]]);
  const still = arrange(180, 2, [{ ...film(0, "c"), kind: "image", seconds: null }]); assert.deepEqual(still.map((c) => c.close), [false, true], "tek fotoğraf bir uzak bir yakın gösterilir");
  const wide = arrange(90, 1, [{ ...film(0, "b"), kind: "image", width: 1600, height: 800, seconds: null }]); assert.equal(wide[0].framed, true);
});
test("grafik sahnesi gerçek görüntü ister; düz zemin yalnız istenirse", () => {
  const sc = (visual: string, o = {}) => ({ narration: "Bir iki üç dört beş altı yedi sekiz dokuz on.", visual, headline: "a", number_value: 3, number_prefix: "", number_suffix: "", items: [], search_query: "", image_prompt: "", ...o });
  const script = (o = {}) => ({ title: "t", hook: "h", scenes: [sc("vurgu"), sc("buyuk_sayi"), sc("vurgu", { shots: [{ search: "sea", show: "sea" }] })], description: "", hashtags: [], x_text: "", sources: [{ claim: "a", url: "b" }], ...o }) as any;
  const ch = { min_seconds: 10, max_seconds: 20 };
  assert.equal(scriptProblems(script(), ch, ["grafik", "stok"]).filter((p) => p.includes("shots")).length, 2);
  assert.deepEqual(scriptProblems(script({ flat: true }), ch, ["grafik", "stok"]), []); assert.deepEqual(scriptProblems(script(), ch, ["grafik"]), []);
  const r = wordRange(ch, 30); assert.ok(r.lo > 50 && r.hi < 75);
});
test("istekteki zemin rengi kullanılır, yazı ve sayı okunur kalır", () => {
  const s = surface("enerjik", "#39FF14", 1, { background: "#FFFFFF", accent: null, number: "#39FF14", text: null, mute: false });
  assert.equal(s.bg, "#FFFFFF"); assert.ok(contrast(s.ink, s.bg) >= 4); assert.ok(contrast(s.mark, s.bg) >= 3);
});
test("stok kaynaklarından yalnız yeterince büyük ve açık lisanslı görüntü alınır", async () => {
  const real = globalThis.fetch, calls: string[] = [];
  const json = (o: unknown) => new Response(JSON.stringify(o));
  assert.deepEqual(await pexelsVideos("sea"), []); assert.deepEqual(await pixabayVideos("sea"), []);
  setSecret("PEXELS_API_KEY", "px-gizli"); setSecret("PIXABAY_API_KEY", "pb-gizli");
  globalThis.fetch = (async (u: any, init: any) => {
    const url = String(u); calls.push(url);
    if (url.includes("pexels.com/videos")) { assert.equal(new Headers(init.headers).get("authorization"), "px-gizli"); return json({ videos: [{ id: 5, duration: 9, url: "https://www.pexels.com/video/big-waves-5/", image: "i", user: { name: "Ada" }, video_files: [{ file_type: "video/mp4", width: 2160, height: 3840, link: "4k" }, { file_type: "video/mp4", width: 1080, height: 1920, link: "hd" }, { file_type: "video/mp4", width: 540, height: 960, link: "sd" }] }, { id: 6, duration: 9, url: "x", image: "i", user: { name: "B" }, video_files: [{ file_type: "video/mp4", width: 1920, height: 1080, link: "yatay" }] }] }); }
    if (url.includes("pexels.com/v1")) return json({ photos: [{ id: 1, width: 400, height: 600, src: {} }] });
    if (url.includes("pixabay")) return json({ hits: [{ id: 7, tags: "sea", duration: 8, user: "U", pageURL: "p", videos: { small: { url: "s", width: 960, height: 540 }, medium: { url: "m", width: 1920, height: 1080, thumbnail: "t" } } }] });
    const info = (lic: string, o = {}) => ({ url: "o.webm", width: 1920, height: 1080, size: 9e8, duration: 60, thumburl: "t", extmetadata: { License: { value: lic }, Artist: { value: "<b>Can</b>" } }, derivatives: [{ src: "1080.webm", width: 1920, height: 1080, bandwidth: 4e6 }, { src: "480.webm", width: 854, height: 480, bandwidth: 1e6 }], ...o });
    return json({ query: { pages: { 1: { pageid: 1, index: 1, title: "File:Sea.webm", videoinfo: [info("cc-by-4.0")] }, 2: { pageid: 2, index: 2, title: "File:B.webm", videoinfo: [info("cc-by-sa-4.0")] }, 3: { pageid: 3, index: 3, title: "File:C.webm", videoinfo: [info("cc0", { width: 640, height: 360 })] } } } });
  }) as any;
  try {
    const px = await pexelsVideos("sea"); assert.deepEqual(px.map((c) => [c.id, c.url, c.title]), [["px:v5", "hd", "big waves"]]); assert.deepEqual(await pexelsPhotos("sea"), []);
    assert.equal((await pixabayVideos("sea"))[0].url, "m"); await pixabayVideos("Sea "); assert.equal(calls.filter((u) => u.includes("pixabay")).length, 1, "aynı arama 24 saat yeniden sorulmaz");
    const wm = await commonsVideos("sea"); assert.deepEqual(wm.map((c) => [c.id, c.url, c.author]), [["wm:1", "1080.webm", "Can"]]);
    assert.ok(!JSON.stringify([px, wm]).includes("gizli")); assert.ok(!fs.readdirSync(path.join(tmp, "data/onbellek")).some((f) => fs.readFileSync(path.join(tmp, "data/onbellek", f), "utf8").includes("gizli")));
  } finally { globalThis.fetch = real; }
});

test("Pixabay'de yapay zeka görseli elenir, yatay videonun net ama aşırı büyük olmayan kopyası seçilir", async () => {
  const before = globalThis.fetch, size = (w: number, h: number, mb: number) => ({ url: `${h}`, width: w, height: h, size: mb * 1e6, thumbnail: "t" });
  const hit = (id: number, o = {}) => ({ id, tags: "a", duration: 9, user: "U", pageURL: "p", imageWidth: 2000, imageHeight: 3000, videos: { large: size(3840, 2160, 90), medium: size(2560, 1440, 20), small: size(1920, 1080, 9) }, ...o });
  setSecret("PIXABAY_API_KEY", "pb-gizli");
  globalThis.fetch = (async () => new Response(JSON.stringify({ hits: [hit(1, { isLowQuality: true }), hit(2, { isAiGenerated: true }), hit(3), hit(4, { videos: { large: size(3840, 2160, 200), medium: size(2560, 1440, 80), small: size(1920, 1080, 40) } })] }))) as any;
  try {
    assert.deepEqual((await pixabayVideos("soccer")).map((c) => [c.id, c.url]), [["pb:v1", "1440"], ["pb:v3", "1440"], ["pb:v4", "1080"]]);
    assert.deepEqual((await pixabayPhotos("soccer")).map((c) => c.id), ["pb:p1", "pb:p3", "pb:p4"]);
  } finally { globalThis.fetch = before; }
});

test("tam süreye uymayan video: serbest metinde hata, hazır metinde değiştirmeden uyarı", async () => {
  const file = path.join(tmp, "sure.mp4"), ch = { min_seconds: 3, max_seconds: 5 } as any;
  execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "testsrc=s=1080x1920:r=30", "-f", "lavfi", "-i", "sine", "-t", "2", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", file]);
  const free = await checkVideo(file, ch, [], false, 4); assert.match(free.errors.join(), /^Süre 2,0 sn; istenen tam 4 sn$/); assert.equal(free.fps, 30);
  const given = await checkVideo(file, ch, [], true, 4); assert.deepEqual(given.errors, []); assert.match(given.warnings.join(), /istenen tam 4 sn.*metni uzatın/);
  const long = await checkVideo(file, ch, [], true, 1); assert.match(long.warnings.join(), /sığmıyor ve değiştirilmedi; süre için metni kısaltın/);
  assert.deepEqual((await checkVideo(file, ch, [], false, 2)).errors, []);
});

test("uzun maddeler ayrılan yere sığana kadar küçülür, kısa maddeler küçülmez", () => {
  const rows = (names: string[]) => (k: number) => names.reduce((n, x) => n + 64 * k + textHeight(x, 84 * k, 500), 0);
  assert.equal(shrink(700, rows(["Bir", "İki"])), 1);
  const long = rows(["Dallas Stadyumu", "MetLife Stadyumu", "Azteca Stadyumu", "Atlanta Stadyumu"]), k = shrink(700, long);
  assert.ok(k < 1 && k >= 0.55 && long(k) <= 700, `oran ${k}`);
  assert.equal(Math.round(textHeight("kısa", 100, 800)), 110); assert.equal(Math.round(textHeight("iki kelime daha var burada", 100, 400)), 550);
});

test("kaynak yazısı varken ekran yazısı onun üstünde biter", () => {
  assert.equal(footFor(""), 640); assert.ok(footFor("Kaynak: FIFA") >= 604 + 37);
  assert.ok(footFor("UEFA 2025/26 Season Statistics, Highlight Communications AG Q2 2026 Report") >= 604 + 74 + 20, "iki satırlık kaynak");
});

test("arşiv yazı tipinde ş, s ile ayrı çengelden kurulmaz", () => {
  const css = fs.readFileSync(path.join(import.meta.dirname, "../remotion/fraunces.css"), "utf8");
  assert.doesNotMatch(css, /U\+0?3\d\d\b/, "birleşen işaretler yazı tipine verilmez");
  for (const f of ["remotion/Short.tsx", "app/globals.css"]) assert.doesNotMatch(fs.readFileSync(path.join(import.meta.dirname, "..", f), "utf8"), /fraunces\/index\.css/);
});
test("fotoğraf yana kayarken kenarda boşluk açılmaz; odak ortadaysa kayma kısalmaz", () => {
  const zooms = [(q: number) => 1.04 + q * 0.12, (q: number) => 1.16 - q * 0.12, (q: number) => 1.5 - q * 0.1];
  for (const zoom of zooms) for (const way of [1, -1] as const) for (let o = 0; o <= 1; o += 0.05) for (let p = 0; p <= 1; p += 0.02) {
    const x = drift(p, way, zoom, o), z = zoom(p), left = o * 1080 * (1 - z) + z * x, right = o * 1080 + z * (1080 + x - o * 1080);
    assert.ok(left <= 1e-6 && right >= 1080 - 1e-6, `odak ${o}, an ${p}, yön ${way}: ${left} ${right}`);
  }
  assert.deepEqual([drift(0, 1, zooms[2], 0.5), drift(1, 1, zooms[2], 0.5)], [-23, 23]);
});
