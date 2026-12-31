import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "otomasyon-konu-birim-"));
process.env.OTOMASYON_KOK = tmp;
process.env.OTOMASYON_VERI = path.join(tmp, "data");
process.env.OTOMASYON_OSASCRIPT = "/usr/bin/true";
fs.mkdirSync(path.join(tmp, "data"), { recursive: true });
// 1.0.0 düzeninde dolu bir veritabanı: taşıma gerçekten bunun üstünde denenir.
{
  const d = new DatabaseSync(path.join(tmp, "data/otomasyon.db"));
  d.exec(`
    CREATE TABLE channels (id INTEGER PRIMARY KEY, name TEXT NOT NULL, prompt TEXT NOT NULL, min_seconds INTEGER NOT NULL DEFAULT 30, max_seconds INTEGER NOT NULL DEFAULT 60,
      styles TEXT NOT NULL DEFAULT '["grafik","stok","gorsel"]', daily_count INTEGER NOT NULL DEFAULT 2, production_on INTEGER NOT NULL DEFAULT 0, auto_publish INTEGER NOT NULL DEFAULT 0,
      publish_start TEXT NOT NULL DEFAULT '10:00', publish_end TEXT NOT NULL DEFAULT '22:00', platforms TEXT NOT NULL DEFAULT '["youtube"]', voice_provider TEXT NOT NULL DEFAULT 'yerel',
      voice_name TEXT NOT NULL DEFAULT 'M1', accent TEXT NOT NULL DEFAULT '#FFD23F', music_volume REAL NOT NULL DEFAULT 0.12);
    CREATE TABLE videos (id INTEGER PRIMARY KEY, channel_id INTEGER NOT NULL REFERENCES channels(id), status TEXT NOT NULL DEFAULT 'sirada', step TEXT, topic TEXT NOT NULL DEFAULT '', angle TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', hashtags TEXT NOT NULL DEFAULT '[]', x_text TEXT NOT NULL DEFAULT '', script TEXT, notes TEXT NOT NULL DEFAULT '[]', revision TEXT, error TEXT,
      attempts INTEGER NOT NULL DEFAULT 0, duration REAL, file TEXT, thumb TEXT, created_at TEXT NOT NULL, scheduled_at TEXT, retry_at TEXT);
    INSERT INTO channels (name, prompt) VALUES ('Eski kanal', 'Eski prompt'), ('İkinci', 'x');
    INSERT INTO videos (channel_id, title, created_at) VALUES (1, 'Eski video', '2026-12-31T10:00:00Z'), (2, 'Öteki', '2026-12-31T10:00:00Z');`);
  d.close();
}
const D = await import("../src/core/db");
const { openLicense } = await import("../src/providers/photos");
const { sameName, placeLabels, drawMap } = await import("../src/providers/map");
const { agent, openJson } = await import("../src/core/net");
const { cleanTags, continueVideo, addPart, seriesContext, brief } = await import("../src/pipeline/plan");
const { planDay } = await import("../src/worker/index");
const { scriptProblems } = await import("../src/pipeline/script");
test.after(() => fs.rmSync(tmp, { recursive: true }));

test("1.0.0 verisi taşınır: kopya alınır, her video kendi kanalının Genel konusuna girer", () => {
  assert.deepEqual(D.topics().map((t) => [t.channel_id, t.name]), [[1, "Genel"], [2, "Genel"]]);
  for (const v of D.videos()) assert.equal(D.topic(v.topic_id)!.channel_id, v.channel_id);
  assert.ok(D.channel(1).styles.includes("foto")); assert.equal(D.channel(1).prompt, "Eski prompt");
  const copy = new DatabaseSync(path.join(tmp, "data/yedek/surum-1.0.0-oncesi-1.1.0.db"));
  assert.equal((copy.prepare("SELECT count(*) n FROM videos").get() as any).n, 2);
  assert.equal(copy.prepare("SELECT 1 FROM sqlite_master WHERE name = 'topics'").get(), undefined); copy.close();
});
test("konu ayarı kanalınkinin üstüne yazılır, boş kalan kanaldan gelir", () => {
  const t = D.createTopic(1, "Tarih", "Belgesel gibi"), at = { channel_id: 1, topic_id: t };
  assert.deepEqual([D.profile(at).voice_name, D.profile(at).min_seconds, D.profile(at).accent, D.profile(at).theme], ["M1", 30, "#FFD23F", "enerjik"]);
  D.updateTopic(t, { voice_name: "F2", min_seconds: 20, max_seconds: 40, accent: "#112233", theme: "arsiv" });
  assert.deepEqual([D.profile(at).voice_name, D.profile(at).min_seconds, D.profile(at).max_seconds, D.profile(at).accent, D.profile(at).theme], ["F2", 20, 40, "#112233", "arsiv"]);
  assert.match(brief(D.profile(at)), /Eski prompt[\s\S]*Belgesel gibi[\s\S]*konu promptu geçerlidir/);
});
test("seri: devam bölümü eklenir, çıkarılan bölümün yeri kapanır, üretilmiş bölüm çıkarılamaz", () => {
  const id = D.createVideo(1, "Kuşatma", { tags: ["osmanlı"] }); D.updateVideo(id, { title: "Büyük kuşatma" });
  const b = continueVideo(D.video(id)!, "Dönüşü anlat"), s = D.series(D.video(id)!.series_id!)!;
  assert.deepEqual([s.name, D.video(id)!.part, D.video(b)!.part, D.video(b)!.tags], ["Büyük kuşatma", 1, 2, ["osmanlı"]]);
  assert.deepEqual(D.video(b)!.requirements, ["Bu bölümde istenen: Dönüşü anlat"]);
  const c = addPart(s, ""); D.updateVideo(c, { file: "video.mp4", status: "hata" });
  assert.equal(D.removePart(c), false); assert.equal(D.removePart(b), true);
  assert.deepEqual(D.parts(s.id).map((v) => [v.id, v.part]), [[id, 1], [c, 2]]);
  assert.equal(D.deleteSeries(s.id), false, "bölümü olan seri silinmez");
  D.updateVideo(id, { script: { scenes: [{ narration: "Anlatılmış bilgi." }] } as any });
  assert.match(seriesContext(D.video(c)!), /2\. bölümü[\s\S]*Anlatılmış bilgi\./);
});
test("video ve seri taşıma; konu silinince içindekiler ilk konuya geçer, son konu silinmez", () => {
  const t = D.createTopic(1, "Gezi", ""), a = D.createVideo(1, "a"), s = D.createSeries(t, "Rota", "", "hazir"), first = D.createVideo(t, "b", { series: s });
  D.moveVideo(a, t, s); assert.deepEqual([D.video(a)!.topic_id, D.video(a)!.part], [t, 2]);
  D.moveVideo(first, 1, null); assert.deepEqual([D.video(first)!.series_id, D.video(a)!.part], [null, 1]);
  assert.equal(D.deleteTopic(t)!.id, 1); assert.deepEqual([D.video(a)!.topic_id, D.series(s)!.topic_id], [1, 1]);
  assert.equal(D.deleteTopic(2), null);
  assert.equal(D.deleteChannel(2), false, "videosu olan kanal silinmez");
  const ch = D.createChannel("Boş", "x"); assert.equal(D.deleteChannel(ch), true);
});
test("kütüphane Türkçe harfle arar, süzgeçler birlikte çalışır", () => {
  const id = D.createVideo(1, "x", { tags: ["ılgaz"] }); D.updateVideo(id, { title: "IŞIK ve İSTANBUL" });
  for (const q of ["ışık", "istanbul", "ILGAZ"]) assert.deepEqual(D.library({ q }, 10).rows.map((v) => v.id), [id], q);
  assert.equal(D.library({ q: "%" }, 10).total, 0, "özel karakter arama sayılmaz");
  assert.equal(D.library({ tag: "ılgaz", status: "sirada", topic: 1 }, 10).total, 1); assert.equal(D.library({ tag: "ılgaz", status: "hata" }, 10).total, 0);
  assert.deepEqual(cleanTags(["#Osmanlı", " #osmanlı ", "", "İSTANBUL"]), ["osmanlı", "istanbul"]);
});
test("günlük üretim açık konular arasında döner, sıra ertesi gün sürer", () => {
  D.db().exec("UPDATE videos SET created_at = '2020-01-01T00:00:00Z', status = 'reddedildi'");
  const a = D.createTopic(1, "A", ""), b = D.createTopic(1, "B", ""), c = D.createTopic(1, "Kapalı", "");
  for (const t of D.topics(1)) D.updateTopic(t.id, { daily: [a, b].includes(t.id) });
  D.updateChannel(1, { production_on: true, daily_count: 3 });
  planDay();
  const made = () => D.videos("sirada").map((v) => v.topic_id).reverse();
  assert.deepEqual(made(), [a, b, a]); planDay(); assert.equal(made().length, 3);
  D.db().exec("UPDATE videos SET created_at = '2020-01-01T00:00:00Z', status = 'reddedildi'");
  planDay(); assert.deepEqual(made(), [b, a, b]); assert.ok(!made().includes(c));
  D.updateChannel(1, { production_on: false });
});
test("yalnız ticari kullanıma açık ve paylaşım şartsız lisanslar geçer", () => {
  for (const [raw, want] of [["cc0", "CC0"], ["CC BY 4.0", "CC BY 4.0"], ["cc-by-2.0-de", "CC BY 2.0"], ["by 2.0", "CC BY 2.0"], ["pd", "Kamu malı"], ["Public domain", "Kamu malı"], ["pdm", "Kamu malı"],
    ["cc-by-sa-4.0", null], ["CC BY-NC 2.0", null], ["cc-by-nd-3.0", null], ["GFDL", null], ["", null], ["fair use", null]] as const) assert.equal(openLicense(raw), want, raw);
});
test("uzun açıklama kısalır, fotoğrafçı adları yayında kalır", async () => {
  const { caption } = await import("../src/publish/platforms");
  const j = { description: "Uzun. ".repeat(600), hashtags: ["a"], credits: ["Ayşe, CC BY 4.0, Wikimedia Commons https://x.example/1"], aiImages: false };
  const c = caption(j, 2200); assert.ok(c.length <= 2200); assert.ok(c.endsWith(j.credits[0])); assert.match(c, /…\n\n#a/);
  assert.ok(caption({ ...j, description: "Kısa" }).startsWith("Kısa\n\n#a"));
});
test("yer adı eşleşmesi ek ve yazım farkına dayanır, başka yeri kabul etmez", () => {
  assert.ok(sameName("Kız Kulesi", "Kız Kulesi")); assert.ok(sameName("Mihrimah Sultan Camii", "Mihrimah Sultan Camii (Üsküdar)")); assert.ok(!sameName("Galata Kulesi", "Beyazıt Meydanı"));
});
test("harita etiketleri üst üste binmez ve ekranda kalır", () => {
  const pts = [["Kız Kulesi", 300, 700], ["Şemsi Paşa Camii", 320, 720], ["Mihrimah Sultan", 700, 690], ["Kuzguncuk", 900, 400]].map(([name, x, y]) => ({ name: name as string, x: x as number, y: y as number }));
  const l = placeLabels(pts);
  for (const [i, a] of l.entries()) { assert.ok(a.x >= 0 && a.x + a.w <= 1080); for (const b of l.slice(i + 1)) assert.ok(Math.abs(a.y - b.y) >= 58 || a.x + a.w <= b.x || b.x + b.w <= a.x, JSON.stringify([a, b])); }
});
test("konumu doğrulanamayan yer haritaya çizilmez, rota için iki yer şarttır", async () => {
  globalThis.fetch = (async () => new Response(JSON.stringify({ query: { pages: { 1: { index: 1, title: "Kız Kulesi", coordinates: [{ lat: 41.0211, lon: 29.0041 }] } } } }))) as typeof fetch;
  await assert.rejects(drawMap([{ name: "Kız Kulesi", lat: 41.02, lon: 29.0 }, { name: "Uydurma Saray", lat: 10, lon: 10 }], "yuruyus", "sade"), /doğrulanamadı: Uydurma Saray/);
});
test("repo adresi yalnız Wikimedia'ya gider; günlük hakkı dolan kaynak yeniden sorulmaz", async () => {
  for (const u of ["https://tr.wikipedia.org/x", "https://upload.wikimedia.org/x", "https://www.wikidata.org/x"]) assert.match(agent(u), /github\.com/);
  for (const u of ["https://api.openverse.org/x", "https://tiles.openfreemap.org/x", "https://routing.openstreetmap.de/x", "https://sahte-wikipedia.org/x", "https://wikipedia.org.kotu.example/x"]) assert.doesNotMatch(agent(u), /github/, u);
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return new Response("{}", { status: 429, headers: { "retry-after": "81667" } }); }) as typeof fetch;
  const t = Date.now();
  for (let i = 0; i < 2; i++) await assert.rejects(openJson("https://dolu.example/a"), /yanıt vermedi/);
  assert.equal(calls, 1); assert.ok(Date.now() - t < 3000);
});
test("senaryo kuralları: harita, fotoğraf ve zaman sahnesi eksikse yakalanır", () => {
  const ch = D.profile({ channel_id: 1, topic_id: 1 });
  const s = (visual: string, o = {}) => ({ narration: "Bu cümle dokuz kelimeden uzun olsun diye biraz daha sürüyor işte.", visual, headline: "x", number_value: null, number_prefix: "", number_suffix: "", items: [], search_query: "", image_prompt: "", ...o });
  const bad = (visual: string, o = {}) => scriptProblems({ title: "t", hook: "h", scenes: [s(visual, o), s("vurgu"), s("vurgu")], description: "", hashtags: [], x_text: "", sources: [] } as any, ch, ["grafik", "foto"]).join(" ");
  const p = (name: string, lat = 41, lon = 29) => ({ name, lat, lon });
  assert.match(bad("foto"), /Sahne 1: foto/); assert.doesNotMatch(bad("foto", { search_query: "Kız Kulesi" }), /foto/);
  assert.match(bad("zaman", { items: [{ display: "1861", label: "a", value: null }] }), /zaman 2-5/);
  assert.match(bad("harita", { places: [p("a")], route: "yuruyus" }), /en az 2 yer/); assert.match(bad("harita", { places: [p("a", 0, 0)] }), /koordinatı geçersiz/);
  assert.doesNotMatch(bad("harita", { places: [p("a"), p("b")], route: "cizgi" }), /harita/);
});
