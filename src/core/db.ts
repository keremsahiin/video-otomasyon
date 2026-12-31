import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { DATA } from "./paths";
import type { Channel, Platform, Post, Script, Service, Step, Video, VideoStatus } from "./types";

let _db: DatabaseSync | null = null;

export function db(): DatabaseSync {
  if (_db) return _db;
  const d = new DatabaseSync(path.join(DATA, "otomasyon.db"));
  d.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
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
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, kind TEXT NOT NULL, base_url TEXT NOT NULL, model TEXT NOT NULL
    );
  `);
  // Sonradan eklenen sütunlar; panel ve işçi aynı anda açılırsa ikincisinin denemesi zararsızdır.
  const addColumn = (table: string, column: string, type: string) => {
    if ((d.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === column)) return;
    try { d.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`); } catch (e) { if (!/duplicate column/.test((e as Error).message)) throw e; }
  };
  addColumn("channels", "text_service", "INTEGER NOT NULL DEFAULT 0");
  addColumn("channels", "image_service", "INTEGER NOT NULL DEFAULT 0");
  addColumn("posts", "uncertain", "INTEGER NOT NULL DEFAULT 0");
  if (!d.prepare("SELECT 1 FROM channels LIMIT 1").get()) {
    d.prepare("INSERT INTO channels (name, prompt) VALUES (?, ?)").run(
      "İlk kanal",
      "Az bilinen, şaşırtıcı ama doğrulanabilir bilgiler. Bilim, tarih, doğa ve günlük hayattan. Merak uyandıran, sade ve akıcı bir anlatım.",
    );
  }
  return (_db = d);
}

export const now = () => new Date().toISOString();
/** Yerel takvim günü (YYYY-AA-GG). UTC kullanılırsa gece yarısı civarında günlük sayı kayar. */
export const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

type Row = Record<string, any>;
type SqlValue = string | number | null;

const toChannel = (r: Row): Channel => ({
  ...(r as any), styles: JSON.parse(r.styles), platforms: JSON.parse(r.platforms),
  production_on: Boolean(r.production_on), auto_publish: Boolean(r.auto_publish),
});
const toVideo = (r: Row): Video => ({
  ...(r as any), hashtags: JSON.parse(r.hashtags), notes: JSON.parse(r.notes),
  script: r.script ? (JSON.parse(r.script) as Script) : null,
});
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
export const createChannel = (name: string, prompt: string) =>
  Number(db().prepare("INSERT INTO channels (name, prompt) VALUES (?, ?)").run(name, prompt).lastInsertRowid);
/** Videosu olan kanal silinmez: geçmiş ve istatistikler ona bağlıdır. */
export const deleteChannel = (id: number) =>
  Boolean(db().prepare("DELETE FROM channels WHERE id = ? AND NOT EXISTS (SELECT 1 FROM videos WHERE channel_id = ?) AND (SELECT count(*) FROM channels) > 1").run(id, id).changes);

export const services = (kind?: Service["kind"]) =>
  (db().prepare("SELECT * FROM services ORDER BY id").all() as unknown as Service[]).filter((s) => !kind || s.kind === kind);
export const service = (id: number) => services().find((s) => s.id === id);
export const createService = (s: Omit<Service, "id">) =>
  Number(db().prepare("INSERT INTO services (name, kind, base_url, model) VALUES (?, ?, ?, ?)").run(s.name, s.kind, s.base_url, s.model).lastInsertRowid);
export function deleteService(id: number) {
  db().prepare("UPDATE channels SET text_service = 0 WHERE text_service = ?").run(id);
  db().prepare("UPDATE channels SET image_service = 0 WHERE image_service = ?").run(id);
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
export function createVideo(channelId: number, topic = ""): number {
  return Number(db().prepare("INSERT INTO videos (channel_id, topic, created_at) VALUES (?, ?, ?)").run(channelId, topic, now()).lastInsertRowid);
}
/** Sıradaki videoyu tek işlemde sahiplenir; iki işçi açılsa bile aynı video iki kez üretilmez. */
export function claimNextVideo(): Video | null {
  const r = db().prepare(
    `UPDATE videos SET status = 'uretiliyor', attempts = attempts + 1, error = NULL
     WHERE id = (SELECT id FROM videos WHERE status = 'sirada' AND (retry_at IS NULL OR retry_at <= ?) ORDER BY id LIMIT 1)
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
