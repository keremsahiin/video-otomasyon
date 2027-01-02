import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { BACKUPS, DB_DIR } from "./paths";
import { STYLES } from "./types";
import type { Channel, Given, Limit, Palette, Platform, Post, Profile, Script, Series, Service, Step, Topic, Video, VideoStatus } from "./types";

let _db: DatabaseSync | null = null;

/** 1.1.0: videolar konulara bağlanır. Yalnız ekleme yapar; önce eski dosyanın kopyası alınır. */
function toTopics(d: DatabaseSync) {
  const has = (sql: string) => Boolean(d.prepare(sql).get());
  if (has("SELECT 1 FROM sqlite_master WHERE name = 'topics'")) return;
  const copy = path.join(BACKUPS, "surum-1.0.0-oncesi-1.1.0.db");
  if (has("SELECT 1 FROM videos LIMIT 1") && !fs.existsSync(copy)) {
    // Her süreç kendi geçici dosyasına yazar; yarıda kesilen kopya yedek sayılmaz.
    const part = `${copy}.${process.pid}`;
    fs.rmSync(part, { force: true });
    try { d.prepare("VACUUM INTO ?").run(part); if (!fs.existsSync(copy)) fs.renameSync(part, copy); } finally { fs.rmSync(part, { force: true }); }
  }
  d.exec("BEGIN IMMEDIATE");
  try {
    if (!has("SELECT 1 FROM sqlite_master WHERE name = 'topics'")) {
      d.exec(`
        CREATE TABLE topics (
          id INTEGER PRIMARY KEY AUTOINCREMENT, channel_id INTEGER NOT NULL REFERENCES channels(id), name TEXT NOT NULL, prompt TEXT NOT NULL DEFAULT '',
          theme TEXT NOT NULL DEFAULT 'enerjik', accent TEXT, voice_name TEXT, min_seconds INTEGER, max_seconds INTEGER, daily INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE series (
          id INTEGER PRIMARY KEY AUTOINCREMENT, topic_id INTEGER NOT NULL REFERENCES topics(id), name TEXT NOT NULL, request TEXT NOT NULL DEFAULT '',
          requirements TEXT NOT NULL DEFAULT '[]', plan TEXT NOT NULL DEFAULT 'hazir', error TEXT, attempts INTEGER NOT NULL DEFAULT 0, retry_at TEXT, created_at TEXT NOT NULL
        );
        ALTER TABLE videos ADD COLUMN topic_id INTEGER REFERENCES topics(id);
        ALTER TABLE videos ADD COLUMN series_id INTEGER REFERENCES series(id);
        ALTER TABLE videos ADD COLUMN part INTEGER NOT NULL DEFAULT 1;
        ALTER TABLE videos ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
        ALTER TABLE videos ADD COLUMN requirements TEXT NOT NULL DEFAULT '[]';
        ALTER TABLE videos ADD COLUMN review TEXT;
        ALTER TABLE videos ADD COLUMN repaired INTEGER NOT NULL DEFAULT 0;
        CREATE INDEX videos_topic ON videos(topic_id);
        CREATE INDEX videos_series ON videos(series_id);
        INSERT INTO topics (channel_id, name) SELECT id, 'Genel' FROM channels;
        UPDATE videos SET topic_id = (SELECT t.id FROM topics t WHERE t.channel_id = videos.channel_id);
        UPDATE channels SET styles = json_insert(styles, '$[#]', 'foto') WHERE styles NOT LIKE '%"foto"%';
      `);
    }
    d.exec("COMMIT");
  } catch (e) { d.exec("ROLLBACK"); throw e; }
}

/** Panel ve işçi birlikte açılınca SQLite bazı kilitlerde beklemeden hata verir; açılış baştan denenir. */
export function db(): DatabaseSync {
  const until = Date.now() + 20_000;
  while (!_db) {
    const d = new DatabaseSync(path.join(DB_DIR, "otomasyon.db"), { timeout: 5000 });
    try { prepare(d); _db = d; } catch (e) {
      d.close();
      if (((e as { errcode?: number }).errcode ?? 0) % 256 !== 5 || Date.now() > until) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 + Math.random() * 100);
    }
  }
  return _db;
}

function prepare(d: DatabaseSync) {
  d.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS channels (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, prompt TEXT NOT NULL,
      min_seconds INTEGER NOT NULL DEFAULT 30, max_seconds INTEGER NOT NULL DEFAULT 60,
      styles TEXT NOT NULL DEFAULT '["grafik","stok","gorsel"]',
      daily_count INTEGER NOT NULL DEFAULT 2, production_on INTEGER NOT NULL DEFAULT 0,
      auto_publish INTEGER NOT NULL DEFAULT 0,
      publish_start TEXT NOT NULL DEFAULT '10:00', publish_end TEXT NOT NULL DEFAULT '22:00',
      platforms TEXT NOT NULL DEFAULT '["youtube","instagram","x","tiktok"]',
      voice_provider TEXT NOT NULL DEFAULT 'yerel', voice_name TEXT NOT NULL DEFAULT 'M1',
      accent TEXT NOT NULL DEFAULT '#FFD23F', music_volume REAL NOT NULL DEFAULT 0.12
    );
    CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY, channel_id INTEGER NOT NULL REFERENCES channels(id),
      status TEXT NOT NULL DEFAULT 'sirada', step TEXT, topic TEXT NOT NULL DEFAULT '', angle TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', hashtags TEXT NOT NULL DEFAULT '[]',
      x_text TEXT NOT NULL DEFAULT '', script TEXT, notes TEXT NOT NULL DEFAULT '[]', revision TEXT, error TEXT,
      attempts INTEGER NOT NULL DEFAULT 0, duration REAL, file TEXT, thumb TEXT,
      created_at TEXT NOT NULL, scheduled_at TEXT, retry_at TEXT
    );
    CREATE INDEX IF NOT EXISTS videos_status ON videos(status);
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY, video_id INTEGER NOT NULL REFERENCES videos(id), platform TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'bekliyor', scheduled_at TEXT NOT NULL, published_at TEXT,
      external_id TEXT, url TEXT, error TEXT, attempts INTEGER NOT NULL DEFAULT 0, retry_at TEXT,
      views INTEGER NOT NULL DEFAULT 0, likes INTEGER NOT NULL DEFAULT 0, comments INTEGER NOT NULL DEFAULT 0,
      shares INTEGER NOT NULL DEFAULT 0, stats_at TEXT, UNIQUE(video_id, platform)
    );
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY, post_id INTEGER NOT NULL REFERENCES posts(id), external_id TEXT NOT NULL,
      author TEXT NOT NULL, text TEXT NOT NULL, likes INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL,
      UNIQUE(post_id, external_id)
    );
    CREATE TABLE IF NOT EXISTS stat_history (
      post_id INTEGER NOT NULL REFERENCES posts(id), day TEXT NOT NULL, views INTEGER NOT NULL,
      likes INTEGER NOT NULL, comments INTEGER NOT NULL, PRIMARY KEY(post_id, day)
    );
    CREATE TABLE IF NOT EXISTS log (
      id INTEGER PRIMARY KEY, at TEXT NOT NULL, level TEXT NOT NULL, video_id INTEGER, message TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS agent_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT, video_id INTEGER NOT NULL REFERENCES videos(id) ON DELETE CASCADE, round INTEGER NOT NULL DEFAULT 0, draft INTEGER NOT NULL DEFAULT 1,
      agent TEXT NOT NULL, task TEXT NOT NULL, status TEXT NOT NULL, activity TEXT NOT NULL DEFAULT '', result TEXT NOT NULL DEFAULT '',
      claude INTEGER NOT NULL DEFAULT 0, again INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL, started_at TEXT, ended_at TEXT
    );
    CREATE INDEX IF NOT EXISTS agent_runs_video ON agent_runs(video_id, id);
    CREATE TABLE IF NOT EXISTS agent_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT, video_id INTEGER NOT NULL REFERENCES videos(id) ON DELETE CASCADE, agent TEXT NOT NULL,
      scene INTEGER NOT NULL DEFAULT 0, text TEXT NOT NULL, at TEXT NOT NULL, used_at TEXT, run_id INTEGER
    );
    CREATE TABLE IF NOT EXISTS agent_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, video_id INTEGER NOT NULL REFERENCES videos(id) ON DELETE CASCADE, round INTEGER NOT NULL DEFAULT 0, draft INTEGER NOT NULL DEFAULT 1,
      by_agent TEXT NOT NULL, to_agent TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL, text TEXT NOT NULL, reply_to INTEGER, at TEXT NOT NULL,
      changes TEXT NOT NULL DEFAULT '[]', applied_at TEXT, answered_at TEXT, error TEXT, attempts INTEGER NOT NULL DEFAULT 0, retry_at TEXT
    );
    CREATE INDEX IF NOT EXISTS agent_messages_video ON agent_messages(video_id, id);
    CREATE TABLE IF NOT EXISTS agent_lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT, channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE, agent TEXT NOT NULL, text TEXT NOT NULL,
      video_id INTEGER NOT NULL REFERENCES videos(id) ON DELETE CASCADE, at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, kind TEXT NOT NULL, base_url TEXT NOT NULL, model TEXT NOT NULL
    );
  `);
  // Sonradan eklenen sütunlar; panel ve işçi aynı anda açılırsa ikincisinin denemesi zararsızdır.
  const addColumn = (table: string, column: string, type: string) => {
    if ((d.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === column)) return false;
    try { d.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`); return true; } catch (e) { if (!/duplicate column/.test((e as Error).message)) throw e; return false; }
  };
  addColumn("channels", "text_service", "INTEGER NOT NULL DEFAULT 0");
  addColumn("channels", "image_service", "INTEGER NOT NULL DEFAULT 0");
  addColumn("posts", "uncertain", "INTEGER NOT NULL DEFAULT 0");
  addColumn("videos", "wish", "TEXT NOT NULL DEFAULT ''");
  addColumn("videos", "given", "TEXT NOT NULL DEFAULT '[]'");
  addColumn("videos", "min_seconds", "INTEGER");
  addColumn("videos", "max_seconds", "INTEGER");
  addColumn("videos", "target_seconds", "INTEGER");
  addColumn("videos", "palette", "TEXT");
  addColumn("videos", "limits", "TEXT NOT NULL DEFAULT '[]'");
  addColumn("videos", "team", "TEXT");
  addColumn("channels", "team", "INTEGER NOT NULL DEFAULT 1");
  addColumn("channels", "plan_approval", "INTEGER NOT NULL DEFAULT 0");
  addColumn("videos", "hold", "TEXT");
  // 1.6.0: ders yalnız bundan sonra biten videolardan çıkarılır.
  if (addColumn("videos", "learned", "INTEGER NOT NULL DEFAULT 0")) d.exec("UPDATE videos SET learned = 1 WHERE file IS NOT NULL");
  // Tek komut: iki süreç birden boş veritabanı görse de kanal bir kez eklenir.
  d.prepare("INSERT INTO channels (name, prompt) SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM channels)").run(
    "İlk kanal",
    "Az bilinen, şaşırtıcı ama doğrulanabilir bilgiler. Bilim, tarih, doğa ve günlük hayattan. Merak uyandıran, sade ve akıcı bir anlatım.",
  );
  // 1.2.0: görselleri ek ücret istemeyen Codex çizer. Sütun yeni eklendiyse bir kez yapılır, sonraki seçim korunur.
  if (addColumn("channels", "ai_scenes", "INTEGER NOT NULL DEFAULT 6")) d.exec("UPDATE channels SET image_service = -1 WHERE image_service = 0");
  toTopics(d);
  // Eski sürüm açıkken eklenmiş kanal ve videolar konusuz kalmasın.
  d.exec(`
    INSERT INTO topics (channel_id, name) SELECT id, 'Genel' FROM channels c WHERE NOT EXISTS (SELECT 1 FROM topics WHERE channel_id = c.id);
    UPDATE videos SET topic_id = (SELECT min(t.id) FROM topics t WHERE t.channel_id = videos.channel_id) WHERE topic_id IS NULL;
  `);
  // SQLite'ın kendi küçültmesi Türkçe harfleri tanımaz; arama bununla yapılır.
  d.function("tr_kucuk", { deterministic: true }, (s) => String(s ?? "").toLocaleLowerCase("tr"));
}

export const now = () => new Date().toISOString();
/** Yerel takvim günü (YYYY-AA-GG). UTC kullanılırsa gece yarısı civarında günlük sayı kayar. */
export const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

type Row = Record<string, any>;
type SqlValue = string | number | null;

const toChannel = (r: Row): Channel => ({
  ...(r as any), styles: JSON.parse(r.styles), platforms: JSON.parse(r.platforms),
  production_on: Boolean(r.production_on), auto_publish: Boolean(r.auto_publish), team: Boolean(r.team), plan_approval: Boolean(r.plan_approval),
});
const toVideo = (r: Row): Video => ({
  ...(r as any), hashtags: JSON.parse(r.hashtags), notes: JSON.parse(r.notes),
  script: r.script ? (JSON.parse(r.script) as Script) : null,
  tags: JSON.parse(r.tags), requirements: JSON.parse(r.requirements), given: JSON.parse(r.given), limits: JSON.parse(r.limits), palette: r.palette ? JSON.parse(r.palette) : null, team: r.team ? JSON.parse(r.team) : null, review: r.review ? JSON.parse(r.review) : null,
});
const toTopic = (r: Row): Topic => ({ ...(r as any), daily: Boolean(r.daily) });
const toSeries = (r: Row): Series => ({ ...(r as any), requirements: JSON.parse(r.requirements) });

export function atomic<T>(job: () => T): T {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try { const r = job(); d.exec("COMMIT"); return r; } catch (e) { d.exec("ROLLBACK"); throw e; }
}
const enc = (v: unknown): SqlValue =>
  v === undefined || v === null ? null : typeof v === "boolean" ? Number(v) : typeof v === "object" ? JSON.stringify(v) : (v as SqlValue);

function update(table: string, id: number, patch: Row) {
  const keys = Object.keys(patch);
  if (!keys.length) return;
  db().prepare(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).run(...keys.map((k) => enc(patch[k])), id);
}

export const channels = () => (db().prepare("SELECT * FROM channels ORDER BY id").all() as Row[]).map(toChannel);
export const channel = (id: number) => {
  const r = db().prepare("SELECT * FROM channels WHERE id = ?").get(id) as Row | undefined;
  if (!r) throw new Error("Kanal bulunamadı");
  return toChannel(r);
};
export const createChannel = (name: string, prompt: string) => atomic(() => {
  const id = Number(db().prepare("INSERT INTO channels (name, prompt, styles, image_service) VALUES (?, ?, ?, -1)").run(name, prompt, JSON.stringify(STYLES)).lastInsertRowid);
  createTopic(id, "Genel", "");
  return id;
});
/** Videosu olan kanal silinmez: geçmiş ve istatistikler ona bağlıdır. */
export const deleteChannel = (id: number) => atomic(() => {
  const used = db().prepare("SELECT 1 FROM topics t WHERE t.channel_id = ? AND (EXISTS (SELECT 1 FROM videos WHERE topic_id = t.id OR channel_id = t.channel_id) OR EXISTS (SELECT 1 FROM series WHERE topic_id = t.id))").get(id);
  if (used || channels().length < 2) return false;
  db().prepare("DELETE FROM topics WHERE channel_id = ?").run(id);
  return Boolean(db().prepare("DELETE FROM channels WHERE id = ?").run(id).changes);
});

export const topics = (channelId?: number) =>
  (db().prepare(`SELECT * FROM topics ${channelId ? "WHERE channel_id = ?" : ""} ORDER BY channel_id, id`).all(...(channelId ? [channelId] : [])) as Row[]).map(toTopic);
export const topic = (id: number) => { const r = db().prepare("SELECT * FROM topics WHERE id = ?").get(id) as Row | undefined; return r ? toTopic(r) : null; };
export const createTopic = (channelId: number, name: string, prompt: string) =>
  Number(db().prepare("INSERT INTO topics (channel_id, name, prompt) VALUES (?, ?, ?)").run(channelId, name, prompt).lastInsertRowid);
export const updateTopic = (id: number, p: Partial<Topic>) => update("topics", id, p);
/** Konu silinince içindekiler aynı kanalın ilk konusuna taşınır; kanalın son konusu silinmez. */
export const deleteTopic = (id: number) => atomic(() => {
  const t = topic(id), to = t && topics(t.channel_id).find((x) => x.id !== id);
  if (!to) return null;
  db().prepare("UPDATE videos SET topic_id = ? WHERE topic_id = ?").run(to.id, id);
  db().prepare("UPDATE series SET topic_id = ? WHERE topic_id = ?").run(to.id, id);
  db().prepare("DELETE FROM topics WHERE id = ?").run(id);
  return to;
});

export const series = (id: number) => { const r = db().prepare("SELECT * FROM series WHERE id = ?").get(id) as Row | undefined; return r ? toSeries(r) : null; };
export const seriesOf = (topicId: number) => (db().prepare("SELECT * FROM series WHERE topic_id = ? ORDER BY id DESC").all(topicId) as Row[]).map(toSeries);
export const allSeries = () => (db().prepare("SELECT * FROM series ORDER BY topic_id, id DESC").all() as Row[]).map(toSeries);
export const updateSeries = (id: number, p: Partial<Series> & { attempts?: number; retry_at?: string | null }) => update("series", id, p);
export const createSeries = (topicId: number, name: string, request: string, plan: Series["plan"]) =>
  Number(db().prepare("INSERT INTO series (topic_id, name, request, plan, created_at) VALUES (?, ?, ?, ?, ?)").run(topicId, name, request, plan, now()).lastInsertRowid);
export const parts = (seriesId: number) => (db().prepare("SELECT * FROM videos WHERE series_id = ? ORDER BY part, id").all(seriesId) as Row[]).map(toVideo);
const renumber = (seriesId: number) => parts(seriesId).forEach((v, i) => { if (v.part !== i + 1) updateVideo(v.id, { part: i + 1 }); });

/** Videoyu başka konuya veya seriye taşır; seride sona eklenir, eski serinin sırası kapanır. */
export const moveVideo = (id: number, topicId: number, seriesId: number | null) => atomic(() => {
  const v = video(id)!;
  if (v.topic_id === topicId && v.series_id === seriesId) return;
  updateVideo(id, { topic_id: topicId, series_id: seriesId, part: seriesId ? parts(seriesId).length + 1 : 1 });
  if (v.series_id) renumber(v.series_id);
});
export const moveSeries = (id: number, topicId: number) => atomic(() => {
  updateSeries(id, { topic_id: topicId });
  db().prepare("UPDATE videos SET topic_id = ? WHERE series_id = ?").run(topicId, id);
});
/** Yalnız hiç üretilmemiş, sırada bekleyen bölüm çıkarılır. */
export const removePart = (id: number) => atomic(() => {
  const v = video(id);
  if (!v || !db().prepare("DELETE FROM videos WHERE id = ? AND status IN ('sirada', 'hata', 'durduruldu', 'plan_bekliyor') AND file IS NULL").run(id).changes) return false;
  if (v.series_id) renumber(v.series_id);
  return true;
});
export const deleteSeries = (id: number) => atomic(() =>
  Boolean(db().prepare("DELETE FROM series WHERE id = ? AND NOT EXISTS (SELECT 1 FROM videos WHERE series_id = ?)").run(id, id).changes));

/** Üretim hattının gördüğü ayarlar: kanalınki, üstüne konununki, onun üstüne istekte söylenen süre. */
export function profile(v: Pick<Video, "channel_id" | "topic_id"> & Partial<Pick<Video, "min_seconds" | "max_seconds">>): Profile {
  const c = channel(v.channel_id), t = topic(v.topic_id);
  return {
    ...c, theme: t?.theme ?? "enerjik", topic_name: t?.name ?? "", topic_prompt: t?.prompt ?? "", accent: t?.accent ?? c.accent, voice_name: t?.voice_name ?? c.voice_name,
    ...(t?.min_seconds && t.max_seconds ? { min_seconds: t.min_seconds, max_seconds: t.max_seconds } : {}),
    ...(v.min_seconds && v.max_seconds ? { min_seconds: v.min_seconds, max_seconds: v.max_seconds } : {}),
  };
}

export const services = (kind?: Service["kind"]) =>
  (db().prepare("SELECT * FROM services ORDER BY id").all() as unknown as Service[]).filter((s) => !kind || s.kind === kind);
export const service = (id: number) => services().find((s) => s.id === id);
export const createService = (s: Omit<Service, "id">) =>
  Number(db().prepare("INSERT INTO services (name, kind, base_url, model) VALUES (?, ?, ?, ?)").run(s.name, s.kind, s.base_url, s.model).lastInsertRowid);
export function deleteService(id: number) {
  db().prepare("UPDATE channels SET text_service = 0 WHERE text_service = ?").run(id);
  db().prepare("UPDATE channels SET image_service = -1 WHERE image_service = ?").run(id);
  db().prepare("DELETE FROM services WHERE id = ?").run(id);
}
export const updateChannel = (id: number, p: Partial<Channel>) => update("channels", id, p);

export const video = (id: number): Video | null => {
  const r = db().prepare("SELECT * FROM videos WHERE id = ?").get(id) as Row | undefined;
  return r ? toVideo(r) : null;
};
export function videos(status?: VideoStatus | VideoStatus[], limit = 200, offset = 0): Video[] {
  const s = status ? ([] as string[]).concat(status) : [];
  const where = s.length ? `WHERE status IN (${s.map(() => "?").join(",")})` : "";
  return (db().prepare(`SELECT * FROM videos ${where} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...s, limit, offset) as Row[]).map(toVideo);
}
export const updateVideo = (id: number, p: Partial<Video> & { retry_at?: string | null }) => update("videos", id, p);
export function createVideo(topicId: number, subject = "", o: { angle?: string; series?: number; requirements?: string[]; tags?: string[]; wish?: string; given?: Given[]; min_seconds?: number | null; max_seconds?: number | null; target_seconds?: number | null; palette?: Palette | null; limits?: Limit[] } = {}): number {
  const t = topic(topicId);
  if (!t) throw new Error("Konu bulunamadı");
  const part = o.series ? parts(o.series).length + 1 : 1;
  return Number(db().prepare("INSERT INTO videos (channel_id, topic_id, topic, angle, series_id, part, requirements, tags, wish, given, min_seconds, max_seconds, target_seconds, palette, limits, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(t.channel_id, topicId, subject, o.angle ?? "", o.series ?? null, part, JSON.stringify(o.requirements ?? []), JSON.stringify(o.tags ?? []), o.wish ?? "", JSON.stringify(o.given ?? []), o.min_seconds ?? null, o.max_seconds ?? null, o.target_seconds ?? null, o.palette ? JSON.stringify(o.palette) : null, JSON.stringify(o.limits ?? []), now()).lastInsertRowid);
}
/** Sıradaki videoyu tek işlemde sahiplenir; aynı video iki kez üretilmez. Serinin bölümleri birlikte üretilmez: sonraki, öncekinin metnine bakar. */
export function claimNextVideo(): Video | null {
  const r = db().prepare(
    `UPDATE videos SET status = 'uretiliyor', attempts = attempts + 1, error = NULL, hold = NULL
     WHERE id = (SELECT id FROM videos WHERE status = 'sirada' AND (retry_at IS NULL OR retry_at <= ?)
       AND NOT EXISTS (SELECT 1 FROM videos b WHERE b.series_id = videos.series_id AND b.status = 'uretiliyor') ORDER BY id LIMIT 1)
     RETURNING *`).get(now()) as Row | undefined;
  return r ? toVideo(r) : null;
}
export const recentTopics = (channelId: number, exclude: number, limit = 150) =>
  (db().prepare("SELECT topic, title FROM videos WHERE channel_id = ? AND id <> ? AND topic <> '' ORDER BY id DESC LIMIT ?").all(channelId, exclude, limit) as Row[])
    .map((r) => (r.title ? `${r.title} (${r.topic})` : r.topic) as string);

export const posts = (videoId?: number) =>
  (videoId
    ? db().prepare("SELECT * FROM posts WHERE video_id = ? ORDER BY id").all(videoId)
    : db().prepare("SELECT * FROM posts ORDER BY scheduled_at DESC LIMIT 1000").all()) as unknown as Post[];
export const post = (id: number) => db().prepare("SELECT * FROM posts WHERE id = ?").get(id) as unknown as Post | undefined;
export const updatePost = (id: number, p: Partial<Post> & { retry_at?: string | null }) => update("posts", id, p);
export function createPost(videoId: number, platform: Platform, at: string, status: Post["status"]) {
  db().prepare("INSERT INTO posts (video_id, platform, scheduled_at, status) VALUES (?, ?, ?, ?) ON CONFLICT(video_id, platform) DO NOTHING")
    .run(videoId, platform, at, status);
}
export function duePosts(): Post[] {
  const t = now();
  return db().prepare("SELECT * FROM posts WHERE status = 'bekliyor' AND scheduled_at <= ? AND (retry_at IS NULL OR retry_at <= ?) ORDER BY scheduled_at")
    .all(t, t) as unknown as Post[];
}

export function log(level: "bilgi" | "uyari" | "hata", message: string, videoId: number | null = null) {
  db().prepare("INSERT INTO log (at, level, video_id, message) VALUES (?, ?, ?, ?)").run(now(), level, videoId, message);
  console.log(`[${new Date().toLocaleTimeString("tr-TR")}] ${videoId ? `#${videoId} ` : ""}${message}`);
}
export const setStep = (id: number, step: Step | null) => updateVideo(id, { step });
export const setting = (key: string) => (db().prepare("SELECT value FROM settings WHERE key = ?").get(key) as Row | undefined)?.value as string | undefined;
export const setSetting = (key: string, value: string) =>
  db().prepare("INSERT INTO settings VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);

export interface Filter { q?: string; topic?: number; series?: number; status?: string; tag?: string; single?: boolean }
export function library(f: Filter, limit: number, offset = 0): { rows: Video[]; total: number } {
  const w: string[] = [], a: SqlValue[] = [];
  const add = (sql: string, ...v: SqlValue[]) => { w.push(sql); a.push(...v); };
  if (f.q) add("instr(tr_kucuk(v.title || ' ' || v.topic || ' ' || v.tags || ' ' || coalesce((SELECT name FROM series WHERE id = v.series_id), '')), ?) > 0", f.q.toLocaleLowerCase("tr"));
  if (f.topic) add("v.topic_id = ?", f.topic);
  if (f.series) add("v.series_id = ?", f.series);
  if (f.single) add("v.series_id IS NULL");
  if (f.status) add("v.status = ?", f.status);
  if (f.tag) add("EXISTS (SELECT 1 FROM json_each(v.tags) WHERE value = ?)", f.tag);
  const where = w.length ? `WHERE ${w.join(" AND ")}` : "";
  return {
    total: (db().prepare(`SELECT count(*) n FROM videos v ${where}`).get(...a) as { n: number }).n,
    rows: (db().prepare(`SELECT v.* FROM videos v ${where} ORDER BY v.id DESC LIMIT ? OFFSET ?`).all(...a, limit, offset) as Row[]).map(toVideo),
  };
}
export const tagCounts = (topicId?: number) =>
  db().prepare(`SELECT j.value tag, count(*) n FROM videos v, json_each(v.tags) j ${topicId ? "WHERE v.topic_id = ?" : ""} GROUP BY j.value ORDER BY n DESC, tag LIMIT 200`).all(...(topicId ? [topicId] : [])) as { tag: string; n: number }[];
export interface TopicStats { id: number; videos: number; waiting: number; live: number; views: number }
export const topicStats = () => new Map((db().prepare(`
  SELECT t.id, count(v.id) videos, coalesce(sum(v.status = 'onay_bekliyor'), 0) waiting, coalesce(sum(v.status = 'yayinda'), 0) live,
    coalesce(sum((SELECT coalesce(sum(views), 0) FROM posts WHERE video_id = v.id)), 0) views
  FROM topics t LEFT JOIN videos v ON v.topic_id = t.id GROUP BY t.id`).all() as unknown as TopicStats[]).map((r) => [r.id, r]));
export const viewsOf = (ids: number[]) =>
  new Map((ids.length ? db().prepare(`SELECT video_id id, sum(views) n FROM posts WHERE video_id IN (${ids.map(() => "?").join(",")}) GROUP BY video_id`).all(...ids) as { id: number; n: number }[] : []).map((r) => [r.id, r.n]));
