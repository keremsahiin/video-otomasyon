/** Sayıları Türkçe okunuşa çevirir. Seslendirme modelleri rakamları tutarsız okuyabildiği için
 *  sese her zaman yazıyla okunuş gider, ekranda ise özgün yazım kalır. */
const ONES = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
const TENS = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];
const GROUPS = ["", "bin", "milyon", "milyar", "trilyon", "katrilyon"];

export function numberToTurkish(n: number): string {
  if (!Number.isSafeInteger(n)) return String(n);
  if (n < 0) return `eksi ${numberToTurkish(-n)}`;
  if (n === 0) return "sıfır";
  const parts: string[] = [];
  for (let g = 0; n > 0; g++, n = Math.floor(n / 1000)) {
    const t = n % 1000;
    if (!t) continue;
    const h = Math.floor(t / 100);
    const words = [h > 1 ? ONES[h] : "", h ? "yüz" : "", TENS[Math.floor((t % 100) / 10)], ONES[t % 10]].filter(Boolean);
    parts.unshift(g === 1 && t === 1 ? "bin" : [...words, GROUPS[g]].filter(Boolean).join(" "));
  }
  return parts.join(" ");
}

const digitsAloud = (s: string) => {
  const zeros = s.match(/^0+/)?.[0].length ?? 0;
  const rest = s.slice(zeros);
  return [...Array(zeros).fill("sıfır"), ...(rest ? [numberToTurkish(Number(rest))] : [])].join(" ");
};

/** Tek bir kelimenin (boşluksuz parça) okunuşu: "%35'i" → "yüzde otuz beşi", "1.500" → "bin beş yüz" */
export function spokenToken(token: string): string {
  return token
    .replace(/(\d)[–-](?=\d)/g, "$1 ")
    .replace(/(%\s?)?(-?)(\d{1,3}(?:\.\d{3})+(?!\d)|\d+)(?:,(\d+))?(%)?(?:['’](\p{L}+))?/gu, (_, pre, minus, int, dec, post, suffix) => {
      const whole = numberToTurkish(Number(int.replaceAll(".", "")));
      const words = [pre || post ? "yüzde" : "", minus ? "eksi" : "", whole, dec ? `virgül ${digitsAloud(dec)}` : ""].filter(Boolean).join(" ");
      return words + (suffix ?? "");
    });
}
export const spoken = (text: string) => text.split(/\s+/).filter(Boolean).map(spokenToken).join(" ");

export const normalize = (s: string) => s.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu, "");

/** İki metnin harf düzeyinde benzerliği (0-1). Ses kontrolünde kullanılır. */
export function similarity(a: string, b: string): number {
  const x = normalize(spoken(a)), y = normalize(spoken(b));
  if (!x.length && !y.length) return 1;
  let prev = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length);
}
