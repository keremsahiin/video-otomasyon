export const STYLES = ["grafik", "foto", "stok", "gorsel"] as const;
export type Style = (typeof STYLES)[number];
export const THEMES = ["enerjik", "arsiv", "sade"] as const;
export type Theme = (typeof THEMES)[number];
export type Platform = "youtube" | "instagram" | "x" | "tiktok";
export const PLATFORMS: Platform[] = ["youtube", "instagram", "x", "tiktok"];

export const STATUSES = ["sirada", "uretiliyor", "plan_bekliyor", "durduruldu", "onay_bekliyor", "onaylandi", "yayinda", "reddedildi", "hata"] as const;
export type VideoStatus = (typeof STATUSES)[number];

/** toplanti ve inceleme yalnız tam ekipte vardır. */
export const STEPS = ["fikir", "toplanti", "senaryo", "inceleme", "ses", "gorseller", "kurgu", "kontrol"] as const;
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
  /** Video sekiz agent'ın toplantısından ve en az üç taslaktan geçer. Kapalıysa tek senarist ve tek son izleme çalışır. */
  team: boolean;
  /** Toplantıdan sonra üretim, plan onaylanana kadar durur. Yalnız tam ekipte geçerlidir. */
  plan_approval: boolean;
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

/** Sahnenin arkasında akan gerçek görüntü: stok aramasında kullanılacak söz ve karede görülmesi gereken. */
export interface Shot { search: string; show: string; /** Kaçıncı seçim: artınca önceki görüntü bırakılıp yenisi aranır. */ take?: number }
export const MOODS = ["epik", "enerjik", "merak", "sakin", "yok"] as const;
export type Mood = (typeof MOODS)[number];
/** İstekte söylenen renkler. `mute`: palet bütün görüntüyü bağlıyorsa çekimlerin kendi renkleri kısılır. */
export interface Palette { background: string | null; accent: string | null; number: string | null; text: string | null; mute: boolean }
/** Yapılması mümkün olmayan şart ve nedeni; üretimden önce belirlenir. */
export interface Limit { requirement: string; why: string }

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
  shots?: Shot[];
  /** search_query ile bulunan ilk görüntünün kaçıncı seçimi. */
  take?: number;
  say?: Say;
  cut?: Cut;
}
/** Seslendirme yönetmeninin sahne için kararı. `text` yalnız noktalamada değişir; `respell` ekranda görünmez. */
export interface Say { text: string; speed: number; respell: { word: string; as: string }[]; /** Artınca cümle yeniden okunur. */ take?: number }
export const ENTERS = ["yukari", "perde", "itme", "yakinlas", "solma"] as const;
export type Enter = (typeof ENTERS)[number];
export const PACES = ["hizli", "normal", "sakin"] as const;
export type Pace = (typeof PACES)[number];
/** Kurgucunun sahne için kararı. Verilmeyen karar tasarımın kendi kuralına kalır. */
export interface Cut { enter: Enter; pace: Pace; chart?: "sutun" | "cubuk" }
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
export interface Given { narration: string; texts: string[]; visual: string; /** İstekte söylenen saniyeler. */ start?: number | null; end?: number | null }

export interface Script {
  title: string;
  hook: string;
  scenes: Scene[];
  description: string;
  hashtags: string[];
  x_text: string;
  sources: { claim: string; url: string }[];
  tags?: string[];
  music?: Mood;
  effects?: boolean;
  /** Son sahnede küçük yazıyla görünen veri kaynağı. */
  source_line?: string;
  /** Kanal sahibi düz renkli zemin istediyse sahnelerin arkasına görüntü konmaz. */
  flat?: boolean;
  /** Seslendirme yönetmeninin seçtiği yerel ses; yoksa kanalın sesi. */
  voice?: string;
}

export const WORKERS = ["fotograf", "video", "metin", "ses", "kurgu"] as const;
/** İşi değiştirebilen agent'lar; her yorum bunlardan birine gider. */
export type Worker = (typeof WORKERS)[number];
export const CRITICS = ["denetci1", "denetci2", "izleyici"] as const;
export type Critic = (typeof CRITICS)[number];
export type Role = Worker | Critic;
/** `scene` 0 ise yorum bütün videoyadır. */
export interface TeamNote { by: Critic | "olcum" | "siz"; to: Worker; scene: number; issue: string; fix: string; serious: boolean; done?: boolean; /** Kullanıcının doğrudan bu agent'a yazdığı notun numarası */ note?: number;
  /** Kanal sahibinin şartından çıkan yorum; buna itiraz edilmez. */ must?: boolean;
  /** İtirazın sonucu ve yorumu yazanın son sözü. */ settled?: "vazgecti" | "israr" | "orta"; talk?: string }
export interface Draft { no: number; /** istek: kullanıcının "şunu değiştir" isteğinin görevlere dağıtılmış hâli */ kind: "istek" | "kagit" | "kurgu"; /** İzleyicinin 10 üzerinden puanı */ score: number | null; missing: number; notes: TeamNote[] }
/** İşi yapanlar ve denetleyenler dışında kayıtta görünenler: planlayan, doğruluk editörü, kısa yolun görsel editörü ve denetçisi, Codex, ölçüm ve kullanıcının kendisi. */
export type Agent = Role | "planci" | "dogruluk" | "gorsel" | "denetci" | "cizer" | "olcum" | "siz";
/** Agent'ın tek bir işi. `round`: kullanıcının kaçıncı değişikliğinden sonra (0: ilk üretim). `claude`: agent "siz" ise değişiklik turu başlatan istek demektir. */
export interface Run {
  id: number; video_id: number; round: number; draft: number; agent: Agent; task: string;
  status: "sirada" | "calisiyor" | "bitti" | "hata" | "durduruldu" | "kesildi";
  activity: string; result: string; claude: number; again: number; at: string; started_at: string | null; ended_at: string | null;
}
export interface AgentNote { id: number; video_id: number; agent: Role; scene: number; text: string; at: string; used_at: string | null; run_id: number | null }
/** Metin yazılmadan önce ekibin birlikte topladıkları. */
export interface Prep {
  facts: { claim: string; url: string; by: Agent }[];
  /** Arşivlerde bulunduğu görülen görüntüler: arama sözü ve karede görünen. */
  found: { by: "fotograf" | "video"; search: string; shows: string; named: boolean }[];
  tips: { by: "ses" | "kurgu"; text: string }[];
  voice?: string;
}
/** Ekip sohbetindeki bir söz. `to_agent` boşsa herkesedir. `changes`: hazır videoda kullanıcının onayını bekleyen değişiklik. */
export interface Message {
  id: number; video_id: number; round: number; draft: number; by_agent: Agent; to_agent: Agent | ""; kind: "gorus" | "yanit" | "itiraz" | "soru" | "cevap" | "karar" | "haber" | "ders"; text: string; reply_to: number | null; at: string;
  changes: { to: Role; scene: number; text: string }[]; applied_at: string | null;
  /** Yalnız kullanıcının sözünde: yanıtlandığı an ve gecikme nedeni. */ answered_at: string | null; error: string | null;
}
/** Agent'ın biten bir videodan çıkardığı ders; aynı kanalın sonraki videolarında hatırlanır. */
export interface Lesson { id: number; channel_id: number; agent: Role; text: string; video_id: number; at: string }
export interface Team {
  plan: { summary: string; tasks: Record<Role, string>; views: { by: Role; view: string }[]; /** Metinden önce araştırılacak sorular ve arşivde bakılacak aramalar */ research?: string[]; look?: { by: "fotograf" | "video"; search: string; named: boolean }[] } | null;
  prep?: Prep;
  drafts: Draft[];
  /** Sıradaki taslaktan önce yapılacak düzeltmeler. */
  /** Sıradaki yorumların çıktığı taslak; 0 kullanıcının isteği */ from: number; todo: TeamNote[];
  /** Kullanıcının değişiklik isteğiyle yeniden üretiliyor. */
  changing: boolean;
  /** Onaya gelen taslağın numarası. */
  best: number | null;
  /** Kullanıcı planı onayladı. */
  approved?: boolean;
  /** Yinelenen toplantıya verilen önceki plan ve kullanıcının sözü. */
  before?: { summary: string; text: string };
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
  /** "Tam 30 saniye" gibi tek süre; video bu uzunlukta biter. */
  target_seconds: number | null;
  palette: Palette | null;
  limits: Limit[];
  team: Team | null;
  review: Review | null;
  /** Son izlemeden sonra yapılan otomatik düzeltme turu sayısı. */
  repaired: number;
  status: VideoStatus;
  /** Üretim sürerken gelen durdurma isteği. */
  hold: string | null;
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

/** `state` yoksa şart karşılandı veya eksik. belirsiz: kareden ve ölçümden anlaşılamadı. olamaz: baştan yapılamaz denmişti. */
export interface Review { requirements: { requirement: string; ok: boolean; note: string; state?: "belirsiz" | "olamaz" }[]; defects: string[] }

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

/** Sahnenin arkasındaki bir çekim. Kareler sahnenin başına göredir. */
export interface Clip {
  file: string; kind: "video" | "image"; from: number; frames: number; seconds: number | null;
  focus: [number, number]; credit: string | null; screen: string | null; framed?: boolean; light?: number;
  /** Aynı görüntünün ikinci gelişi; yakın planla gösterilir ki görüntü değişmiş olsun. */
  close?: boolean;
  /** Videonun kaçıncı karesinden başlar; ikinci gelişinde kaldığı yerden sürer. */
  skip?: number;
}

export interface TimedScene extends Scene {
  /** Sahnenin videodaki ilk karesi ve uzunluğu. Ses, görüntüden ayrı olarak `voice` karesinde başlar. */
  from: number;
  frames: number;
  voice: number;
  clips?: Clip[];
  /** Arkadaki görüntüyü yapay zeka çizdi. */
  drawn?: boolean;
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
/** Sıradaki taslağın numarası; kullanıcının değişiklik isteği taslak sayılmaz. */
export const draftNo = (t: Team) => t.drafts.filter((d) => d.kind !== "istek").length + 1;
