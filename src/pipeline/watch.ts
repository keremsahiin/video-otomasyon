import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { askClaude, type Part } from "../providers/claude";
import { run } from "../core/run";
import { FPS } from "../core/timing";
import type { Review, TimedScene, Video } from "../core/types";

const schema = z.object({
  requirements: z.array(z.object({ no: z.number().int(), state: z.enum(["karsilandi", "eksik", "belirsiz"]), note: z.string().describe("Eksikse nedeni, belirsizse neyin anlaşılamadığı; tek kısa cümle. Karşılandıysa boş.") })),
  defects: z.array(z.object({ scene: z.number().int(), issue: z.string().describe("Tek kısa cümle"), serious: z.boolean().describe("İzleyiciyi yanıltan, okunmayan veya videoyu amatör gösteren kusur") })),
  fix: z.string().describe("Karşılanmayan şart veya ciddi kusur varsa senariste verilecek düzeltme: hangi sahnede ne değişecek. Yoksa boş."),
});

export interface Watched { fixedText: boolean; facts: string[]; request: string }
/** Son izlemenin her denetçi için geçerli kuralları. */
export const WATCH_RULES = `- Her şart için karar ver. Şart yalnız sesle veya yalnız görüntüyle karşılanabiliyorsa ona göre bak. Süre, çözünürlük, kare hızı, sahne saniyeleri, müzik, ses efekti, renk ve görüntülerin lisansı için "ölçülenler" listesi kesindir; kareden tahmin etme.
- "karsilandi" yalnız gördüğün, duyulan metinde okuduğun veya ölçülenler listesinde bulduğun şey içindir. Kanıt yoksa karşılandı deme: kareden de ölçümden de anlaşılamıyorsa "belirsiz", yapılmadığı görülüyorsa "eksik" yaz. Hareket ve geçişte ölçülenler listesindeki kurgu bilgisi kanıttır.
- Listede birbiriyle çelişen şart varsa sonra gelen geçerlidir.
- Kusur ararken: kesilmiş veya üst üste binmiş yazı, okunmayan yazı, söylenenle ilgisiz görüntü, yanlış yer, kişi, olay veya yıl gösteren görüntü, arkasında görüntü olmayan boş sahne, yazım hatası. Alt kısımdaki kelime kelime altyazının yarım cümle olması, ekrandaki küçük kaynak yazısı ve alttaki ilerleme çizgisi kusur değildir. Zevk meselesi olan şeyleri yazma; kusur yoksa boş liste döndür.`;

/** Bitmiş videonun her çekiminden bir kare alır ve izleyene verilecek anlatımı kurar. Kareler `look` bitene kadar durur. */
export async function watched<T>(file: string, v: Video, scenes: TimedScene[], usable: string, problems: string[], o: Watched, look: (content: Part[]) => Promise<T>): Promise<T> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "izle-"));
  try {
    const content: Part[] = [];
    const total = Math.max(...scenes.map((s) => s.from + s.frames)) / FPS;
    // Görüntü değiştikçe yeni kare alınır; son kare sahnenin sonuna yakındır ki yazı ve sayılar tamamlanmış olsun.
    const shots = scenes.map((s, i) => {
      const cuts = (s.clips?.length ?? 0) > 1 ? s.clips!.slice(0, -1).map((c) => c.from + c.frames * 0.7) : s.frames > FPS * 4 ? [s.frames * 0.3] : [];
      return { i, s, frames: [...cuts, s.frames * 0.86].map((f, k) => ({ t: (s.from + f) / FPS, jpg: path.join(tmp, `${i}-${k}.jpg`) })) };
    });
    const first = path.join(tmp, "ilk.jpg");
    await Promise.all([[0.4, first] as const, ...shots.flatMap((x) => x.frames.map((f) => [f.t, f.jpg] as const))].map(([t, jpg]) => run("ffmpeg", ["-y", "-v", "error", "-ss", t.toFixed(2), "-i", file, "-frames:v", "1", "-vf", "scale=432:-2", "-q:v", "3", jpg])));
    content.push({ text: `Video: ${v.title}\nToplam ${total.toFixed(1)} saniye, ${scenes.length} sahne.\n\nİlk kare (0,4. saniye):` }, { image: first });
    for (const { i, s, frames } of shots) content.push({ text: `Sahne ${i + 1} (${s.visual}, ${(s.from / FPS).toFixed(1)}-${((s.from + s.frames) / FPS).toFixed(1)}. saniye${s.screen_credit ? `, ${s.screen_credit}` : ""}). Söylenen: ${s.narration}` }, ...frames.flatMap((f) => [{ text: `${f.t.toFixed(1)}. saniye:` }, { image: f.jpg }]));
    content.push({ text: `\nDosyadan ve kurgudan ölçülenler (kesin bilgi):\n${o.facts.map((f) => `- ${f}`).join("\n")}${scenes.some((s) => s.visual === "gorsel") ? "\nHareket: gorsel sahnelerde kamera, öndeki nesne ve ortamdaki parçacıklar hareket eder; kareler bunun tek anıdır." : ""}${o.request ? `\n\nKanal sahibinin isteğinin aslı (metin, sayı ve sıra karşılaştırması için; yalnız bu videoya düşen kısmı geçerlidir):\n<istek_metni>\n${o.request}\n</istek_metni>` : ""}\n\nİstenen şartlar:\n${v.requirements.map((r, i) => `${i + 1}. ${r}`).join("\n") || "yok"}\n\nÜretimde bilinen sorunlar:\n${problems.join("\n") || "yok"}\n\nSenaristin kullanabildiği sahne türleri: ${usable}${o.fixedText ? "\nSeslendirmeyi ve ekran yazılarını kanal sahibi hazır verdi; fix alanında bunların değişmesini isteme." : ""}` });
    return await look(content);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/** Ekip kapalıyken tek denetçi; düzeltmeyi senaristin diliyle yazar. */
export const watchVideo = (file: string, v: Video, scenes: TimedScene[], usable: string, problems: string[], o: Watched): Promise<Review & { fix: string }> =>
  watched(file, v, scenes, usable, problems, o, async (content) => {
    const r = await askClaude({
      agent: "denetci", task: "Bitmiş videoyu izliyor", tell: (x) => [...x.requirements.filter((k) => k.state !== "karsilandi").map((k) => `- ${v.requirements[k.no - 1] ?? "Şart"}: ${k.note}`), ...x.defects.map((d) => `- Sahne ${d.scene}: ${d.issue}`)].join("\n") || "Eksik bulmadı",
      schema, effort: "medium", prompt: content,
      system: `Yayın öncesi son izlemeyi yapan titiz bir video denetçisisin. Yalnızca gördüğün kareye ve söylenen metne dayanırsın.
${WATCH_RULES}
- fix alanında yalnız senaristin yapabileceği şeyi iste: sahnenin türü, metni, ekran yazısı, arkadaki görüntülerin arama sözü (shots, İngilizce), müziğin havası, kaynak yazısı, harita yerleri. Belirsiz şart için fix yazma. Tasarım veya yazı tipi isteme. Sorunsuz sahnelere dokundurma.`,
    });
    return {
      requirements: v.requirements.map((requirement, i) => { const x = r.requirements.find((k) => k.no === i + 1), state = x?.state ?? "belirsiz"; return { requirement, ok: state === "karsilandi", note: x ? x.note : "Denetlenemedi", ...(state === "belirsiz" ? { state } : {}) }; }),
      defects: r.defects.filter((d) => d.serious).map((d) => `Sahne ${d.scene}: ${d.issue}`), fix: r.fix.replace(/\\"/g, '"').trim(),
    };
  });
