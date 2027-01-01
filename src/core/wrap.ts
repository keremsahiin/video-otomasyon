/** Ekran yazısının yaklaşık yüksekliği. Harf eni, kalın Türkçe yazıda puntonun yaklaşık 0,52'si kadardır. */
export function textHeight(text: string, size: number, width: number, line = 1.1): number {
  const most = Math.max(1, Math.floor(width / (size * 0.52)));
  let lines = 1, used = 0;
  for (const w of text.trim().split(/\s+/)) {
    if (used && used + 1 + w.length > most) { lines++; used = 0; }
    used += (used ? 1 : 0) + w.length;
  }
  return lines * size * line;
}
/** Satırların tamamı ayrılan yüksekliğe sığana kadar küçülen oran; okunurluk için 0,55'in altına inmez. */
export function shrink(room: number, height: (k: number) => number): number {
  let k = 1;
  while (k > 0.55 && height(k) > room) k -= 0.05;
  return Math.max(0.55, Math.round(k * 100) / 100);
}
/** Son sahnede altyazının hemen üstünde duran veri kaynağı. */
export const SOURCE = { bottom: 604, size: 31, line: 1.2, width: 870 };
/** Ekran yazısının inebileceği en alt çizgi. Kaynak yazısı varsa yazı onun üstünde biter. */
export const footFor = (source: string) => (source.trim() ? Math.round(SOURCE.bottom + textHeight(source, SOURCE.size, SOURCE.width, SOURCE.line) + 30) : 640);
