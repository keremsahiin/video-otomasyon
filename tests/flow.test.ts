import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

// Gerçek veriye ve anahtarlara dokunmamak için modüller geçici klasörle yüklenir.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "otomasyon-"));
process.env.OTOMASYON_KOK = tmp;
process.env.OTOMASYON_VERI = path.join(tmp, "data");
const D = await import("../src/core/db");
const { videoDir } = await import("../src/core/paths");
const { setSecret, secret, has, accountKey, serviceKey } = await import("../src/core/secrets");
const { approve, cancelPlan, reschedule } = await import("../src/publish/schedule");
const { publishDue, recoverPosts, refreshStats } = await import("../src/publish/run");
const { planDay, produceNext } = await import("../src/worker/index");
const { usableStyles, scriptProblems } = await import("../src/pipeline/script");
test.after(() => fs.rmSync(tmp, { recursive: true }));

const ready = () => {
  const id = D.createVideo(1, "konu");
  fs.writeFileSync(path.join(videoDir(id), "video.mp4"), Buffer.alloc(5 * 1024 * 1024));
  fs.writeFileSync(path.join(videoDir(id), "kunye.json"), JSON.stringify({ credits: ["Ada / Pexels"], aiImages: true }));
  D.updateVideo(id, { status: "onay_bekliyor", file: "video.mp4", title: "Başlık", description: "Açıklama", hashtags: ["bilgi"], x_text: "Metin https://a.b" });
  return id;
};
const due = (id: number) => D.db().prepare("UPDATE posts SET scheduled_at = ?, retry_at = NULL WHERE video_id = ?").run(new Date(Date.now() - 1000).toISOString(), id);
const by = (id: number, p: string) => D.posts(id).find((x) => x.platform === p)!;
const connectAll = (channelId: number, v: string) => {
  for (const k of ["X_API_KEY", "X_API_SECRET", "YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET"] as const) setSecret(k, "ortak");
  for (const k of ["X_ACCESS_TOKEN", "X_ACCESS_SECRET", "INSTAGRAM_USER_ID", "INSTAGRAM_ACCESS_TOKEN", "YOUTUBE_REFRESH_TOKEN"] as const) setSecret(accountKey(channelId, k), v);
};
type Call = { url: string; method: string; body: any; auth: string };
const fake = (fn: (c: Call) => unknown) => {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: any, init: any = {}) => {
    const c = { url: String(url), method: init.method ?? "GET", body: init.body, auth: new Headers(init.headers).get("authorization") ?? "" };
    calls.push(c);
    const r = fn(c);
    return r instanceof Response ? r : new Response(JSON.stringify(r));
  }) as typeof fetch;
  return calls;
};

test("anahtarlar yalnız sahibine açık dosyada saklanır ve silinebilir", () => {
  D.updateChannel(1, { image_service: 0 });
  setSecret("OPENAI_API_KEY", " sk-deneme ");
  assert.equal(secret("OPENAI_API_KEY"), "sk-deneme");
  assert.equal(fs.statSync(path.join(tmp, ".env")).mode & 0o777, 0o600);
  assert.throws(() => setSecret("OPENAI_API_KEY", "a\nX_API_KEY=b"));
  assert.throws(() => setSecret("PATH" as any, "x"));
  assert.deepEqual(usableStyles(D.channel(1)), ["grafik", "stok", "gorsel", "foto"]);
  setSecret("OPENAI_API_KEY", "");
  assert.equal(has("OPENAI_API_KEY"), false);
  assert.deepEqual(usableStyles(D.channel(1)), ["grafik", "stok", "foto"]);
});
test("bağlı olmayan platformlar elle paylaşıma düşer, çift onay ikinci kayıt açmaz", () => {
  const id = ready();
  approve(id); approve(id);
  assert.equal(D.video(id)!.status, "onaylandi");
  assert.deepEqual(D.posts(id).map((p) => p.status), ["elle", "elle", "elle", "elle"]);
});
test("X, Instagram ve YouTube paylaşımı doğru adımlarla yapılır", async () => {
  connectAll(1, "k1");
  const id = ready();
  approve(id); due(id);
  const calls = fake((c) => {
    if (c.url.endsWith("/initialize")) return { data: { id: "m1" } };
    if (c.url.endsWith("/finalize")) return { data: { id: "m1" } };
    if (c.url.endsWith("/2/tweets")) return { data: { id: "t1" } };
    if (c.url.endsWith("/k1/media")) return { id: "box" };
    if (c.url.includes("status_code")) return { status_code: "FINISHED" };
    if (c.url.endsWith("/media_publish")) return { id: "ig1" };
    if (c.url.includes("permalink")) return { permalink: "https://www.instagram.com/reel/a/" };
    if (c.url.includes("oauth2.googleapis.com")) return { access_token: "at", expires_in: 3600 };
    if (c.url.includes("uploadType=resumable")) return new Response("{}", { headers: { location: "https://yukle.example/1" } });
    if (c.url === "https://yukle.example/1") return { id: "yt1" };
    return {};
  });
  await publishDue();
  assert.deepEqual(["youtube", "instagram", "x", "tiktok"].map((p) => [by(id, p).status, by(id, p).external_id]), [["yayinda", "yt1"], ["yayinda", "ig1"], ["yayinda", "t1"], ["elle", null]]);
  assert.equal(D.video(id)!.status, "yayinda");
  assert.equal(calls.filter((c) => c.url.endsWith("/append")).length, 2);
  const tweet = JSON.parse(calls.find((c) => c.url.endsWith("/2/tweets"))!.body);
  assert.deepEqual(tweet, { text: "Metin", media: { media_ids: ["m1"] }, made_with_ai: true });
  const n = calls.length;
  await publishDue();
  assert.equal(calls.length, n, "yayınlanan gönderi tekrar paylaşılmaz");
});
test("son adımdan önceki hata yeniden denenir, son adımdaki hata asla kendiliğinden denenmez", async () => {
  const a = ready(); approve(a); due(a);
  fake((c) => (c.url.includes("oauth2") ? { access_token: "at", expires_in: 3600 } : c.url.includes("uploadType") ? new Response("{}", { headers: { location: "https://yukle.example/1" } }) : new Response("bozuk", { status: 503 })));
  await publishDue();
  assert.equal(by(a, "youtube").status, "hata");
  assert.match(by(a, "youtube").error!, /ulaşmış olabilir/);
  assert.equal(by(a, "x").status, "bekliyor");
  const calls = fake(() => ({}));
  await publishDue();
  assert.equal(calls.length, 0, "bekleme süresi dolmadan denenmez");
  for (let i = 0; i < 2; i++) { due(a); fake(() => new Response("bozuk", { status: 503 })); await publishDue(); }
  assert.equal(by(a, "x").status, "hata");
});
test("yarıda kesilen paylaşım kullanıcıya sorulur", () => {
  const id = ready(); approve(id);
  D.updatePost(by(id, "x").id, { status: "gonderiliyor" });
  recoverPosts();
  assert.equal(by(id, "x").status, "hata");
});
test("istatistik ve yorumlar kaydedilir, yineleme oluşmaz", async () => {
  const p = D.posts().find((x) => x.platform === "youtube" && x.status === "yayinda")!;
  D.db().prepare("UPDATE posts SET status = 'elle' WHERE id <> ?").run(p.id);
  const c = { snippet: { topLevelComment: { id: "c1", snippet: { authorDisplayName: "Ali", textDisplay: "Güzel", likeCount: 1, publishedAt: "2026-12-31T10:00:00Z" } } } };
  for (const views of ["50", "80"]) {
    fake((r) => (r.url.includes("commentThreads") ? { items: [c] } : { items: [{ statistics: { viewCount: views, likeCount: "5", commentCount: views === "50" ? "1" : "2" } }] }));
    D.updatePost(p.id, { stats_at: null });
    await refreshStats();
  }
  assert.equal(D.post(p.id)!.views, 80);
  assert.equal((D.db().prepare("SELECT count(*) n FROM comments").get() as any).n, 1);
  assert.equal((D.db().prepare("SELECT count(*) n FROM stat_history").get() as any).n, 1);
});
test("günlük plan sayıyı aşmaz, kapalıyken üretmez", () => {
  D.db().exec("DELETE FROM comments; DELETE FROM stat_history; DELETE FROM posts; DELETE FROM videos;");
  planDay();
  assert.equal(D.videos().length, 0);
  D.updateChannel(1, { production_on: true, daily_count: 3 });
  planDay(); planDay();
  assert.equal(D.videos().length, 3);
});
test("üretim hatası üç denemeden sonra durur", async () => {
  D.db().exec("DELETE FROM videos;");
  const id = D.createVideo(1, "konu");
  D.updateVideo(id, { angle: "a", script: { title: "t", hook: "", scenes: [{ narration: "Merhaba" }], description: "", hashtags: [], x_text: "", sources: [] } as any });
  for (let i = 0; i < 3; i++) { D.updateVideo(id, { retry_at: null }); assert.equal(await produceNext(), true); }
  assert.equal(D.video(id)!.status, "hata");
  assert.equal(await produceNext(), false);
});
test("senaryo kuralları eksik grafiği yakalar", () => {
  const s = { narration: "bir iki üç", visual: "cubuk_grafik", headline: "", number_value: null, number_prefix: "", number_suffix: "", items: [], search_query: "", image_prompt: "" } as const;
  const p = scriptProblems({ title: "t", hook: "h", scenes: [{ ...s, items: [] }], description: "", hashtags: [], x_text: "", sources: [] }, D.channel(1), ["grafik"]);
  assert.ok(p.some((x) => x.includes("cubuk_grafik")) && p.some((x) => x.includes("kaynak")) && p.some((x) => x.includes("kelime")));
});

const reset = () => D.db().exec("DELETE FROM comments; DELETE FROM stat_history; DELETE FROM posts; DELETE FROM videos;");

test("P4: iki kanal ayrı hesaplarla paylaşır, bağlı olmayan kanal başkasının hesabını kullanmaz", async () => {
  reset();
  const second = D.createChannel("İkinci", "Başka konu");
  const publish = async () => {
    const id = ready();
    D.updateVideo(id, { channel_id: second });
    approve(id); due(id);
    const calls = fake((c) => (c.url.endsWith("/media") ? { id: "box" } : c.url.includes("status_code") ? { status_code: "FINISHED" } : { id: "z", data: { id: "z" } }));
    await publishDue();
    return { id, calls };
  };
  const a = await publish();
  assert.deepEqual(D.posts(a.id).map((p) => p.status), ["elle", "elle", "elle", "elle"]);
  assert.equal(a.calls.length, 0);
  setSecret(accountKey(second, "INSTAGRAM_USER_ID"), "k2");
  setSecret(accountKey(second, "INSTAGRAM_ACCESS_TOKEN"), "gizli2");
  const b = await publish();
  assert.equal(by(b.id, "instagram").status, "yayinda");
  const ig = b.calls.filter((c) => c.url.includes("facebook.com"));
  assert.ok(ig.some((c) => c.url.endsWith("/k2/media")) && ig.every((c) => /gizli2$/.test(c.auth) && !c.url.includes("/k1/")));
  assert.equal(D.deleteChannel(second), false, "videosu olan kanal silinmez");
  assert.equal(D.deleteChannel(D.createChannel("Boş", "x")), true);
});
test("P2: iptal edilen video kuyruğa döner, yayına çıkmış veya çıkmış olabilecek gönderi korunur", () => {
  reset();
  const a = ready(); approve(a);
  assert.equal(cancelPlan(a), "geri_alindi");
  assert.deepEqual([D.video(a)!.status, D.video(a)!.scheduled_at, D.posts(a).length], ["onay_bekliyor", null, 0]);
  assert.equal(cancelPlan(a), "iptal_edilemez");
  approve(a);
  assert.equal(D.posts(a).length, 4, "iptalden sonra yeniden onaylanabilir");
  D.updatePost(by(a, "x").id, { status: "hata", uncertain: 1 });
  assert.equal(cancelPlan(a), "kalanlar_iptal");
  assert.deepEqual(D.posts(a).map((p) => p.platform), ["x"]);
  assert.equal(D.video(a)!.status, "onaylandi");
  const b = ready(); approve(b);
  const at = new Date(Date.now() + 5 * 3600_000);
  assert.equal(reschedule(b, at), true);
  assert.ok(D.posts(b).every((p) => p.scheduled_at === at.toISOString()));
  assert.throws(() => reschedule(b, new Date(Date.now() - 1000)), /Geçmiş/);
});
test("P1: elle girilen linkler platforma göre denetlenir, kimlik çıkarılır", async () => {
  const { parseLink } = await import("../src/publish/links");
  assert.equal(parseLink("youtube", "https://www.youtube.com/shorts/abc-1?si=x").externalId, "abc-1");
  assert.equal(parseLink("youtube", "https://youtu.be/abc_1").externalId, "abc_1");
  assert.equal(parseLink("youtube", "https://www.youtube.com/watch?v=q1").externalId, "q1");
  assert.equal(parseLink("x", "https://x.com/ben/status/123").externalId, "123");
  assert.equal(parseLink("tiktok", "https://www.tiktok.com/@a/video/1").externalId, null);
  for (const [p, u] of [["x", "https://kotux.com/status/1"], ["youtube", "http://youtube.com/watch?v=1"], ["instagram", "javascript:alert(1)"], ["tiktok", "merhaba"]] as const) assert.throws(() => parseLink(p, u));
});
test("P3: OpenAI uyumlu servis: şema desteği yoksa düz JSON'a geçer, bozuk yanıtı düzelttirir", async () => {
  const { askService, checkBaseUrl, serviceImage } = await import("../src/providers/custom");
  const { z } = await import("zod");
  assert.equal(checkBaseUrl(" https://api.ornek.com/v1/ "), "https://api.ornek.com/v1");
  assert.equal(checkBaseUrl("http://localhost:11434/v1"), "http://localhost:11434/v1");
  for (const u of ["http://api.ornek.com/v1", "abc", "https://a:b@ornek.com", "https://ornek.com/?key=1", "file:///etc/passwd"]) assert.throws(() => checkBaseUrl(u));
  const s = D.service(D.createService({ name: "Deneme", kind: "metin", base_url: "https://s.example/v1", model: "m" }))!;
  setSecret(serviceKey(s.id), "sk-s");
  let n = 0;
  const calls = fake((c) => {
    const b = JSON.parse(c.body);
    if (b.response_format.type === "json_schema") return new Response("desteklenmiyor", { status: 400 });
    return { choices: [{ message: { content: n++ ? "```json\n{\"a\":1}\n```" : "{\"a\":\"x\"}" } }] };
  });
  assert.deepEqual(await askService(s, { schema: z.object({ a: z.number() }), system: "s", prompt: "p" }), { a: 1 });
  assert.equal(calls.length, 3);
  assert.ok(calls.every((c) => c.auth === "Bearer sk-s"));
  fake(() => ({ choices: [{ message: { content: "{}" } }] }));
  await assert.rejects(askService(s, { schema: z.object({ a: z.number() }), system: "s", prompt: "p" }), /istenen biçimde/);
  fake(() => ({ data: [{ url: "http://baska.example/a.png" }] }));
  await assert.rejects(serviceImage(s, "p"), /güvenli olmayan/);
  D.updateChannel(1, { text_service: s.id });
  D.deleteService(s.id);
  assert.equal(D.channel(1).text_service, 0);
});
test("P5: bildirim Mac yardımcısına bir kez verilir, aynısı tekrarlanmaz, kapatılabilir", async () => {
  const { notify } = await import("../src/core/notify"), { helperAlive, helperReport } = await import("../src/core/mac");
  const told = () => helperReport().split("\n").filter((l) => l.startsWith("bildirim"));
  assert.equal(helperAlive(), false); D.db().exec("DELETE FROM notices");
  await notify("Başlık", "a\tb\nc"); await notify("Başlık", "a\tb\nc");
  D.setSetting("bildirim", "0"); await notify("Başka", "b"); D.setSetting("bildirim", "1");
  assert.deepEqual(told(), ["bildirim\tBaşlık\ta b c"], "sekme ve satır sonu satırı bölmez"); assert.deepEqual(told(), []); assert.equal(helperAlive(), true);
  D.db().prepare("INSERT INTO notices (title, text, at) VALUES ('Eski', '', ?)").run(new Date(Date.now() - 2 * 3600_000).toISOString());
  assert.deepEqual(told(), [], "Mac kapalıyken biriken eski bildirim yağmaz");
});
test("P6: Mac yalnız iş varken uyanık tutulur; otomatik başlama ayarı yardımcıya gider", async () => {
  const { helperReport, keepAwake } = await import("../src/core/mac");
  reset(); assert.equal(keepAwake(), false);
  const id = D.createVideo(1, "x"); assert.equal(keepAwake(), true);
  D.updateVideo(id, { status: "durduruldu" }); assert.equal(keepAwake(), false);
  D.updateVideo(id, { status: "sirada", retry_at: new Date(Date.now() + 3 * 3600_000).toISOString() }); assert.equal(keepAwake(), false, "saatler sonraki deneme için beklenmez");
  D.updateVideo(id, { status: "uretiliyor" }); D.setSetting("uyanik", "0"); assert.equal(keepAwake(), false); D.setSetting("uyanik", "1"); assert.equal(keepAwake(), true);
  assert.match(helperReport(), /^uyanik\t1\nbaslangic\t0\n/); D.setSetting("baslangic", "1"); assert.match(helperReport(), /baslangic\t1/); D.setSetting("baslangic", "0"); reset();
});
test("P7: yedek açılıp okunur, 14 günden eskisi silinir, anahtar içermez", async () => {
  const { backup, backups } = await import("../src/core/maintenance");
  const { DatabaseSync } = await import("node:sqlite");
  const { BACKUPS } = await import("../src/core/paths");
  setSecret("OPENAI_API_KEY", "sk-cok-gizli");
  for (let i = 1; i <= 16; i++) fs.writeFileSync(path.join(BACKUPS, `otomasyon-2020-01-${String(i).padStart(2, "0")}.db`), "");
  const f = backup()!;
  assert.equal(backup(), null, "günde bir kez");
  assert.equal(backups().length, 14);
  assert.ok((new DatabaseSync(f).prepare("SELECT count(*) n FROM channels").get() as any).n >= 1);
  assert.ok(!fs.readFileSync(f).includes("sk-cok-gizli"));
});
test("P8: yalnız eski ve bitmiş videoların ara dosyaları silinir", async () => {
  const { cleanOldFiles } = await import("../src/core/maintenance");
  reset();
  const make = (status: any, days: number) => {
    const id = ready();
    for (const f of ["ses-a.wav", "gorsel-b.jpg"]) fs.writeFileSync(path.join(videoDir(id), f), "x");
    D.db().prepare("UPDATE videos SET status = ?, created_at = ? WHERE id = ?").run(status, new Date(Date.now() - days * 86400_000).toISOString(), id);
    return () => fs.readdirSync(videoDir(id)).sort();
  };
  const old = make("yayinda", 40), fresh = make("yayinda", 5), waiting = make("onay_bekliyor", 90);
  D.setSetting("temizlik", "0");
  assert.equal(cleanOldFiles(), 0);
  D.setSetting("temizlik", "1");
  assert.ok(cleanOldFiles() > 0);
  assert.deepEqual(old(), ["kunye.json", "video.mp4"]);
  assert.equal(fresh().length, 4);
  assert.equal(waiting().length, 4);
});

test("R1: Claude hataları doğru sınıflanır", async () => {
  const { temporaryReason } = await import("../src/core/errors");
  for (const t of ["You've hit your session limit", "usage limit reached", "API Error: 429", "Overloaded", "rate_limit_error", "OAuth token has expired", "Not logged in · Please run /login", "getaddrinfo ENOTFOUND api.anthropic.com"]) assert.ok(temporaryReason(t), t);
  for (const t of ["Failed to generate structured output", "author alanı geçersiz", "Reached maximum number of turns (40)", "exceeded the output token maximum", "error_during_execution"]) assert.equal(temporaryReason(t), null, t);
});
test("R1: geciken videolar boş saatlere yayılır, az geciken hemen paylaşılır", async () => {
  reset(); connectAll(1, "k1");
  D.updateChannel(1, { daily_count: 3 });
  const late = [ready(), ready(), ready()];
  for (const id of late) { approve(id); D.db().prepare("UPDATE posts SET scheduled_at = ? WHERE video_id = ?").run(new Date(Date.now() - 30 * 3600_000).toISOString(), id); D.updateVideo(id, { scheduled_at: new Date(Date.now() - 30 * 3600_000).toISOString() }); }
  const calls = fake(() => ({}));
  await publishDue();
  assert.equal(calls.length, 0);
  const at = late.map((id) => D.video(id)!.scheduled_at!);
  assert.equal(new Set(at).size, 3);
  assert.ok(at.every((t) => new Date(t).getTime() > Date.now()));
  assert.ok(late.every((id, i) => D.posts(id).every((p) => p.scheduled_at === at[i])));
  D.db().prepare("UPDATE posts SET scheduled_at = ? WHERE video_id = ?").run(new Date(Date.now() - 3600_000).toISOString(), late[0]);
  fake(() => new Response("bozuk", { status: 503 }));
  await publishDue();
  assert.ok(D.posts(late[0]).some((p) => p.attempts === 1), "2 saatten az geciken denenir");
});
test("R1: paylaşılacak yer yoksa onay yarım kalmaz", () => {
  reset();
  const before = D.channel(1).platforms;
  D.updateChannel(1, { platforms: [] });
  const id = ready();
  assert.throws(() => approve(id), /paylaşılacak yer/);
  assert.equal(D.video(id)!.status, "onay_bekliyor");
  D.updateChannel(1, { platforms: before });
});
test("R1: bağlı olmayan gönderiler istatistik sırasını tıkamaz", async () => {
  reset();
  const other = D.createChannel("Hesapsız", "x");
  const old = new Date(Date.now() - 3600_000).toISOString();
  for (let i = 0; i < 25; i++) { const id = ready(); D.updateVideo(id, { channel_id: other }); D.createPost(id, "youtube", old, "yayinda"); D.updatePost(by(id, "youtube").id, { external_id: `e${i}`, published_at: old }); }
  const id = ready(); D.createPost(id, "youtube", old, "yayinda"); D.updatePost(by(id, "youtube").id, { external_id: "asil", published_at: old });
  fake((c) => (c.url.includes("oauth2") ? { access_token: "at", expires_in: 3600 } : { items: [{ statistics: { viewCount: "9" } }] }));
  await refreshStats(); await refreshStats();
  assert.equal(by(id, "youtube").views, 9);
});
test("R1: kota dolunca kanalın sıradaki videoları tek tek denenmez", async () => {
  reset();
  const s = D.createService({ name: "Kapalı", kind: "metin", base_url: "https://s.example/v1", model: "m" });
  fake(() => new Response("dolu", { status: 429 }));
  const { askService } = await import("../src/providers/custom");
  const { TemporaryError } = await import("../src/core/errors");
  const { z } = await import("zod");
  await assert.rejects(askService(D.service(s)!, { schema: z.object({}), system: "", prompt: "" }), TemporaryError);
});
