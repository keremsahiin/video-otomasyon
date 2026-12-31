import type { Page } from "playwright-core";

/** Açık sayfada yatay taşma, etiketsiz alan, adsız düğme ve soluk yazı arar. */
export function inspect(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [], c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgb = (s: string) => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const lum = (x: number[]) => { const f = x.slice(0, 3).map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
    if (document.documentElement.scrollWidth > innerWidth) out.push(`yatay taşma ${document.documentElement.scrollWidth}`);
    for (const i of document.querySelectorAll<HTMLInputElement>("input:not([type=hidden]),select,textarea")) if (!i.labels?.length && !i.getAttribute("aria-label")) out.push(`etiketsiz alan ${i.name}`);
    for (const b of document.querySelectorAll("button,a:not([aria-hidden])")) if (!b.textContent!.trim() && !b.getAttribute("aria-label")) out.push("adsız düğme");
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const el = w.currentNode.parentElement!; if (!w.currentNode.textContent!.trim() || !el.checkVisibility() || el.closest("script,style,button:disabled,option:disabled")) continue;
      let bg = [255, 255, 255, 0]; for (let n: HTMLElement | null = el; n && bg[3] < 1; n = n.parentElement) { const x = rgb(getComputedStyle(n).backgroundColor); if (x[3] === 1) bg = x; }
      const a = lum(rgb(getComputedStyle(el).color)), b = lum(bg), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (k < 4.5) out.push(`kontrast ${k.toFixed(1)}: ${w.currentNode.textContent!.trim().slice(0, 30)}`);
    }
    return [...new Set(out)];
  });
}
