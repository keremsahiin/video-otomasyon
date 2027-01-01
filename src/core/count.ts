const SCALE = /^(bin|milyon|milyar|trilyon|km|kg|ton|metre|dolar|euro|tl|derece)[.,!?]*$/i;
/** Yazıdaki rakamlar ve hemen ardından gelen ölçü ("6 MİLYAR"); vurgu rengiyle yazılır. */
export const numberWords = (words: string[]): boolean[] => words.map((w, i) => /\d/.test(w) || (i > 0 && /\d/.test(words[i - 1]) && SCALE.test(w.toLocaleLowerCase("tr"))));

/** Ekran yazısındaki tek sayıyı sıfırdan sayar: "6,81 MİLYON" → "3,40 MİLYON" → "6,81 MİLYON".
 *  Yıl, tarih, skor ve birden çok sayı içeren yazı sayılmaz. */
export function countUp(text: string, p: number): string {
  const found = text.match(/\d+(?:[.,]\d+)*/g);
  if (p >= 1 || found?.length !== 1) return text;
  const raw = found[0], grouped = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(raw), comma = /^\d+,\d+$/.test(raw), dot = !grouped && /^\d+\.\d+$/.test(raw);
  if (!grouped && !comma && !dot && !/^\d+$/.test(raw)) return text;
  const n = Number(dot ? raw : raw.replace(/\./g, "").replace(",", "."));
  const around = text.replace(raw, "");
  if (!grouped && !comma && !dot && n >= 1000 && n <= 2100) return text;
  if (/^\s*\.?\s*(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)/i.test(text.slice(text.indexOf(raw) + raw.length)) || /\d$/.test(around.trim()) || /[a-zçğıöşü]\d|\d[a-zçğıöşü]/i.test(text)) return text;
  const decimals = dot ? raw.split(".")[1].length : raw.split(",")[1]?.length ?? 0;
  const s = (n * Math.max(0, p)).toLocaleString(dot ? "en-US" : "tr-TR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouped });
  return text.replace(raw, s);
}
