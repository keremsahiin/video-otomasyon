import { normalize } from "../core/turkish";
import type { Given, Scene, Script } from "../core/types";

const IMAGE = ["foto", "stok", "gorsel", "harita"];
const showsHook = (s: Scene, i: number) => i === 0 && (IMAGE.includes(s.visual) || s.visual === "vurgu");
const number = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });

/** Sahnede gerçekten görünen yazılar, okundukları sırayla; kurgudaki (Short.tsx) kurallarla aynıdır. */
export function screenTexts(s: Scene, i: number, hook: string): string[] {
  if (showsHook(s, i)) return [hook];
  if (IMAGE.includes(s.visual) || s.visual === "vurgu") return [s.headline];
  // Sayı üstte, birimi ve başlığı altındadır.
  if (s.visual === "buyuk_sayi") return [`${s.number_prefix} ${number(s.number_value ?? 0)} ${s.number_suffix} ${s.headline}`];
  return [s.headline, ...s.items.flatMap((x) => [`${x.label} ${x.display}`, `${x.display} ${x.label}`, `${x.display} ${s.headline}`, `${s.headline} ${x.display}`])];
}

/** Hazır metni senaryoya kelimesi kelimesine geri koyar; sahne sayısı tutmuyorsa dokunmaz. */
export function pin(script: Script, given: Given[]): Script {
  if (!given.length || script.scenes.length !== given.length) return script;
  let hook = script.hook;
  const scenes = script.scenes.map((s, i) => {
    const g = given[i], out = { ...s, narration: g.narration || s.narration };
    if (g.texts.length === 1 && (IMAGE.includes(s.visual) || s.visual === "vurgu")) { out.headline = g.texts[0]; if (showsHook(s, i)) hook = g.texts[0]; }
    return out;
  });
  return { ...script, hook, scenes };
}

/** Hazır sahnelere uymayan yerler. Boş dizi: hepsi yerinde. */
export function givenProblems(script: Script, given: Given[]): string[] {
  if (!given.length) return [];
  if (script.scenes.length !== given.length) return [`Hazır metin: istekte ${given.length} sahne var, senaryoda ${script.scenes.length}. Her hazır sahne tek sahne olmalı.`];
  return given.flatMap((g, i) => {
    const shown = screenTexts(script.scenes[i], i, script.hook).map(normalize);
    const missing = g.texts.filter((t) => !shown.some((x) => x.includes(normalize(t))));
    return [
      ...(g.narration && normalize(g.narration) !== normalize(script.scenes[i].narration) ? [`Hazır metin: ${i + 1}. sahnenin seslendirmesi istektekinden farklı.`] : []),
      ...missing.map((t) => `Hazır metin: ${i + 1}. sahnede "${t}" yazısı ekranda eksik, farklı veya sırası bozuk.`),
    ];
  });
}

export const allSpoken = (given: Given[]) => given.length > 0 && given.every((g) => g.narration);
export const givenPrompt = (given: Given[]) => !given.length ? "" :
  `\nKanal sahibi sahneleri hazır yazdı:\n<hazir_sahneler>\n${JSON.stringify(given.map((g, i) => ({ sahne: i + 1, seslendirme: g.narration, ekran_yazilari: g.texts, goruntu: g.visual, ...(g.start != null && g.end != null ? { saniye: `${g.start}-${g.end}` } : {}) })))}\n</hazir_sahneler>
- Tam ${given.length} sahne yaz, aynı sırayla. seslendirme alanını narration'a, ekran yazılarını ekrana kelimesi kelimesine koy; ekleme, çıkarma, düzeltme yapma. Boş olanı sen yaz.
- Ekran yazısı nereye: ilk sahne foto, stok, gorsel, harita veya vurgu ise yalnız hook görünür. Öteki sahnelerde bu türlerde yalnız headline görünür. Birden çok yazı veya büyük bir sayı varsa liste, buyuk_sayi, karsilastirma ya da cubuk_grafik kullan ve yazıları headline, label, display ve sayı alanlarına böl (ör. "6,81 MİLYON SEYİRCİ": display "6,81 MİLYON", label "SEYİRCİ"). buyuk_sayi ekranda önce sayıyı, altında birimi, onun altında headline'ı gösterir; yazı sayıyla başlamıyorsa (ör. "YAKLAŞIK 6 MİLYAR KİŞİ") vurgu kullanıp tamamını headline'a yaz. Grafik için uydurma sayı ekleme.
- İstenen görüntüyü elindeki sahne türleriyle olabildiğince karşıla.
- Kelime sayısı, cümle uzunluğu ve anlatım kuralları hazır metinlere uygulanmaz. Hazır bir sayıyı doğrulayamasan da değiştirme; denetimde ayrıca işaretlenecek.\n`;
