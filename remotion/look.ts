import type { Palette, Theme } from "../src/core/types";

const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mix = (a: string, b: string, t: number) => { const [x, y] = [rgb(a), rgb(b)]; return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; };
export const lum = (hex: string) => { const [r, g, b] = rgb(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Vurgu rengi zemin üstünde okunmuyorsa okunana kadar koyulaştırılır veya açılır. */
export const readable = (color: string, bg: string, min = 3.2) => {
  const to = lum(bg) > 0.3 ? "#000000" : "#ffffff";
  for (let t = 0; t <= 1; t += 0.08) { const c = mix(color, to, t); if (contrast(c, bg) >= min) return c; }
  return to;
};
export const textOn = (bg: string, dark = "#0E1116") => (contrast("#ffffff", bg) >= 3 ? "#ffffff" : dark);

export type Enter = "yukari" | "perde" | "itme" | "yakinlas" | "solma";
export interface Look { font: string; dark: string; radius: number; weight: number; spacing: string; wide: number; enters: Enter[] }
export const LOOKS: Record<Theme, Look> = {
  enerjik: { font: "'Bricolage Grotesque Variable', sans-serif", dark: "#0E1116", radius: 22, weight: 800, spacing: "-0.03em", wide: 0.6, enters: ["yukari", "perde", "itme", "yakinlas"] },
  arsiv: { font: "'Fraunces Variable', serif", dark: "#231A12", radius: 4, weight: 640, spacing: "-0.015em", wide: 0.6, enters: ["solma", "perde"] },
  sade: { font: "'Instrument Sans Variable', sans-serif", dark: "#15202B", radius: 30, weight: 680, spacing: "-0.03em", wide: 0.59, enters: ["solma", "itme", "solma"] },
};
/** Grafik sahnenin zemini, yazısı ve vurgusu. Art arda sahneler aynı zeminde kalmaz. */
export function surface(theme: Theme, accent: string, index: number, palette: Palette | null = null) {
  // Zemin rengi istekte söylendiyse bütün sahneler onda kalır.
  if (palette?.background) {
    const bg = palette.background, ink = readable(palette.text ?? (contrast(bg, "#ffffff") >= 4 ? "#ffffff" : "#0E1116"), bg, 4);
    return { bg, ink, mark: readable(palette.number ?? accent, bg), light: contrast(bg, "#000000") > contrast(bg, "#ffffff") };
  }
  const alt = index % 3 === 1, dark = LOOKS[theme].dark;
  const bg = theme === "enerjik" ? (alt ? accent : dark) : theme === "arsiv" ? (alt ? dark : "#EFE5CF") : alt ? mix("#ffffff", accent, 0.2) : "#F6F8F9";
  const ink = theme === "enerjik" ? (alt ? textOn(accent, dark) : "#F6F1E7") : theme === "arsiv" && alt ? "#F3E9D2" : dark;
  return { bg, ink, mark: theme === "enerjik" && alt ? ink : readable(accent, bg), light: contrast(bg, "#000000") > contrast(bg, "#ffffff") };
}
export type Surface = ReturnType<typeof surface>;
