export type Style = "grafik" | "stok" | "gorsel";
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
  /** 0: OpenAI */
  image_service: number;
}

/** Panelden eklenen, OpenAI uyumlu servis. */
export interface Service { id: number; name: string; kind: "metin" | "gorsel"; base_url: string; model: string }

export interface Word { text: string; start: number; end: number }

/** Senaryodaki bir sahne. Görsel türü sahneye göre değişir; tarz videoda karışabilir. */
export interface Scene {
  narration: string;
  visual: "buyuk_sayi" | "liste" | "karsilastirma" | "cubuk_grafik" | "vurgu" | "stok" | "gorsel";
  headline: string;
  number_value: number | null;
  number_prefix: string;
  number_suffix: string;
  items: { label: string; value: number | null; display: string }[];
  search_query: string;
  image_prompt: string;
}

export interface Script {
  title: string;
  hook: string;
  scenes: Scene[];
  description: string;
  hashtags: string[];
  x_text: string;
  sources: { claim: string; url: string }[];
}

export interface Video {
  id: number;
  channel_id: number;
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
  asset_seconds: number | null;
  credit: string | null;
}
