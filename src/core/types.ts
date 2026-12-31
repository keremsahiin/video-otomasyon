export const STYLES = ["grafik", "foto", "stok", "gorsel"] as const;
export type Style = (typeof STYLES)[number];
export const THEMES = ["enerjik", "arsiv", "sade"] as const;
export type Theme = (typeof THEMES)[number];
export type Platform = "youtube" | "instagram" | "x" | "tiktok";
export const PLATFORMS: Platform[] = ["youtube", "instagram", "x", "tiktok"];

export const STATUSES = ["sirada", "uretiliyor", "onay_bekliyor", "onaylandi", "yayinda", "reddedildi", "hata"] as const;
export type VideoStatus = (typeof STATUSES)[number];

export const STEPS = ["fikir", "senaryo", "ses", "gorseller", "kurgu", "kontrol"] as const;
export type Step = (typeof STEPS)[number];

export interface Channel {
  id: number;
  name: string;
  prompt: string;
  min_seconds: number;
  max_seconds: number;
  styles: Style[];
  daily_count: number;
  production_on: boolean;
  auto_publish: boolean;
  publish_start: string;
  publish_end: string;
  platforms: Platform[];
  voice_provider: "yerel" | "elevenlabs";
  voice_name: string;
  accent: string;
  music_volume: number;
  /** 0: Claude */
  text_service: number;
  /** -1: Codex (ChatGPT üyeliği), 0: OpenAI API (ücretli) */
  image_service: number;
  /** Bir videoda yapay zekanın çizdiği en çok sahne. */
  ai_scenes: number;
}

/** Kanalın altındaki konu (ör. Tarih). Boş bırakılan ayar kanaldan gelir. `videos.topic` ise tek videonun işlediği konudur. */
export interface Topic {
  id: number;
  channel_id: number;
  name: string;
  prompt: string;
  theme: Theme;
  accent: string | null;
  voice_name: string | null;
  min_seconds: number | null;
  max_seconds: number | null;
  /** Günlük üretim bu konudan da video üretir. */
  daily: boolean;
}

/** Tek bir istekten doğan bölümler. `plan` "bekliyor" iken Claude isteği bölümlere ayırır. */
export interface Series {
  id: number;
  topic_id: number;
  name: string;
  request: string;
  requirements: string[];
  plan: "bekliyor" | "hazir" | "hata";
  error: string | null;
  created_at: string;
}

/** Kanal ayarlarının üstüne konunun ayarları yazılmış hâli; üretim hattı yalnız bunu görür. */
export interface Profile extends Channel { theme: Theme; topic_name: string; topic_prompt: string }

/** Panelden eklenen, OpenAI uyumlu servis. */
export interface Service { id: number; name: string; kind: "metin" | "gorsel"; base_url: string; model: string }

export interface Word { text: string; start: number; end: number }

/** Senaryodaki bir sahne. Görsel türü sahneye göre değişir; tarz videoda karışabilir. */
export interface Scene {
  narration: string;
  visual: "buyuk_sayi" | "liste" | "karsilastirma" | "cubuk_grafik" | "zaman" | "harita" | "vurgu" | "foto" | "stok" | "gorsel";
  headline: string;
  number_value: number | null;
  number_prefix: string;
  number_suffix: string;
  items: { label: string; value: number | null; display: string }[];
  search_query: string;
  alt_query?: string;
  image_prompt: string;
  /** Yalnız gorsel: öndeki tek nesne. Boşsa sahne tek katmanlıdır. */
  layer_prompt?: string;
  camera?: Camera;
  layer_motion?: LayerMotion;
  air?: Air;
  places?: Place[];
  route?: "yuruyus" | "cizgi" | "yok";
}
export const CAMERAS = ["yaklas", "uzaklas", "sag", "sol", "yukari"] as const;
export type Camera = (typeof CAMERAS)[number];
export const LAYER_MOTIONS = ["salin", "yaklas", "yuksel", "sagdan", "soldan", "don"] as const;
export type LayerMotion = (typeof LAYER_MOTIONS)[number];
export const AIRS = ["yok", "toz", "yagmur", "kar", "kivilcim", "sis"] as const;
export type Air = (typeof AIRS)[number];
/** Arka plandan ayrı hareket eden, saydam zeminli nesne. `bottom`: nesne görselin altından çıkıyor, ekranın altına oturur. */
export interface Layer { file: string; w: number; h: number; bottom: boolean }
export interface Place { name: string; lat: number; lon: number }

/** Kullanıcının hazır yazdığı sahne: seslendirmesi, ekran yazıları ve görüntü tarifi. */
export interface Given { narration: string; texts: string[]; visual: string }

export interface Script {
  title: string;
  hook: string;
  scenes: Scene[];
  description: string;
  hashtags: string[];
  x_text: string;
  sources: { claim: string; url: string }[];
  tags?: string[];
}

export interface Video {
  id: number;
  channel_id: number;
  topic_id: number;
  series_id: number | null;
  part: number;
  /** Paneldeki gruplama etiketleri; yayın etiketleri `hashtags` alanındadır. */
  tags: string[];
  /** Kullanıcının bu videodan istediği, bitince denetlenen şartlar. */
  requirements: string[];
  /** Kullanıcının yalnız bu video için yazdığı istek (devam bölümü), kısaltılmamış. */
  wish: string;
  /** İstekte hazır verilen sahneler; metinleri değiştirilmez. */
  given: Given[];
  /** İstekte söylenen süre. Boşsa konu ve kanal ayarı geçerlidir. */
  min_seconds: number | null;
  max_seconds: number | null;
  review: Review | null;
  /** Son izlemenin otomatik düzeltmesi en çok bir kez yapılır. */
  repaired: number;
  status: VideoStatus;
  step: Step | null;
  topic: string;
  angle: string;
  title: string;
  description: string;
  hashtags: string[];
  x_text: string;
  script: Script | null;
  notes: string[];
  revision: string | null;
  error: string | null;
  attempts: number;
  duration: number | null;
  file: string | null;
  thumb: string | null;
  created_at: string;
  scheduled_at: string | null;
}

export interface Review { requirements: { requirement: string; ok: boolean; note: string }[]; defects: string[] }

export interface Post {
  id: number;
  video_id: number;
  platform: Platform;
  status: "bekliyor" | "gonderiliyor" | "yayinda" | "elle" | "hata";
  scheduled_at: string;
  published_at: string | null;
  external_id: string | null;
  url: string | null;
  error: string | null;
  attempts: number;
  /** Platforma ulaşmış olabilir; iptal edilince kaydı silinmez. */
  uncertain: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  stats_at: string | null;
}

export interface TimedScene extends Scene {
  audio: string;
  duration: number;
  words: Word[];
  asset: string | null;
  asset_kind: "video" | "image" | null;
  /** Fotoğrafın kırpılırken görünür kalacak noktası (yüzde). */
  focus?: [number, number];
  /** Yüz veya asıl konu ekranın üstündeyse yazı alta, altyazının üstüne iner. */
  title_low?: boolean;
  map?: MapData | null;
  asset_seconds: number | null;
  layer?: Layer | null;
  credit: string | null;
  screen_credit?: string | null;
  /** Yatay veya küçük fotoğraf büyütülüp bozulmasın diye çerçeve içinde gösterilir. */
  framed?: boolean;
}

export interface MapData {
  pins: { no?: number; name: string; x: number; y: number; at: number; label: { x: number; y: number; w: number; align: "left" | "right" } }[];
  route: string | null;
  km: number | null;
}
