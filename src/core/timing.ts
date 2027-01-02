import type { Pace, Scene } from "./types";

export const FPS = 30;
/** Sahneler arasında kısa bir nefes payı. */
const GAP = 0.18;
const frames = (s: number) => Math.round(s * FPS);

/** Görüntünün değiştiği kare ile sesin başladığı kare ayrıdır: istenen saniyede kesilen sahnenin sesi biraz taşabilir. */
export interface Slot { from: number; frames: number; voice: number }
export interface Plan { slots: Slot[]; total: number; /** Ses, istenen sondan kaç kare taştı */ over: number; /** En geç başlayan ses, sahnesinden kaç kare sonra */ lag: number }

/** `starts`: istekte söylenen sahne başlangıçları (saniye). `total`: istenen toplam süre (saniye). */
export function schedule(voices: number[], o: { starts?: number[] | null; total?: number | null } = {}): Plan {
  const want = o.total ? frames(o.total) : 0;
  if (o.starts?.length === voices.length && want) {
    const cuts = o.starts.map((s, i) => (i ? frames(s) : 0));
    let free = 0, lag = 0;
    const at = voices.map((d, i) => {
      const v = Math.max(cuts[i] + (i ? 2 : 0), free);
      lag = Math.max(lag, v - cuts[i]);
      free = v + Math.ceil(d * FPS) + 3;
      return v;
    });
    const total = Math.max(want, free + 2);
    return { slots: cuts.map((from, i) => ({ from, frames: (cuts[i + 1] ?? total) - from, voice: at[i] })), total, over: total - want, lag };
  }
  const own = voices.map((d) => Math.ceil((d + GAP) * FPS));
  const sum = own.reduce((a, b) => a + b, 0), spare = Math.max(0, want - sum);
  // Artan süre sahnelere uzunluklarıyla orantılı dağılır; konuşma bitince görüntü ve müzik sürer.
  const len = own.map((n) => n + Math.floor((spare * n) / sum));
  len[len.length - 1] += spare - len.reduce((a, n, i) => a + n - own[i], 0);
  let from = 0;
  const slots = len.map((n) => { const s = { from, frames: n, voice: from }; from += n; return s; });
  return { slots, total: from, over: want ? Math.max(0, sum - want) : 0, lag: 0 };
}

export const MAX_PACE = 1.25;
/** Metnin istenen süreye sığması için gereken en düşük ses hızı. Görüntüden 1 saniyeden çok geri kalan ses de hızlandırılır. */
export function paceFor(voices: number[], o: Parameters<typeof schedule>[1]): number {
  for (let p = 1; p < MAX_PACE; p += 0.01) { const s = schedule(voices.map((d) => d / p), o); if (!s.over && s.lag <= FPS) return Math.round(p * 100) / 100; }
  return MAX_PACE;
}

/** Karşılaştırma grafiğinin biçimi: kurgucu seçmediyse dört maddeye kadar üç boyutlu sütun, sonrası yatay çubuk. */
export const chartOf = (s: Pick<Scene, "cut" | "items">) => s.cut?.chart ?? (s.items.length <= 4 ? "sutun" : "cubuk");

/** Uzun sahnede görüntü 2-3 saniyede bir değişir; kurgucu bunu hızlandırıp yavaşlatabilir. */
export const shotCount = (n: number, pace: Pace = "normal") => Math.min(pace === "hizli" ? 6 : 4, Math.max(1, Math.round(n / FPS / { hizli: 1.9, normal: 2.6, sakin: 3.8 }[pace])));
export function splitShots(n: number, count: number): { from: number; frames: number }[] {
  return Array.from({ length: count }, (_, i) => { const a = Math.round((n * i) / count), b = Math.round((n * (i + 1)) / count); return { from: a, frames: b - a }; });
}

/** Fotoğrafın yana kayması (piksel). Kayma, o andaki büyütmenin odağın iki yanında açtığı payı aşmaz; aşarsa kenarda zemin görünür.
 *  İki uç sığıyorsa arası da sığar: büyütme düz değişirken pay, iki ucu birleştiren çizginin altına inmez. */
export function drift(p: number, way: 1 | -1, zoom: (p: number) => number, origin: number, width = 1080): number {
  const end = (q: number) => { const room = width * (1 - 1 / zoom(q)); return Math.min(origin * room, Math.max((origin - 1) * room, way * (q - 0.5) * 46)); };
  return end(0) + (end(1) - end(0)) * p;
}
