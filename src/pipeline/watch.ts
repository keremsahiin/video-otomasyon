import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { askClaude, type Part } from "../providers/claude";
import { run } from "../core/run";
import { FPS, sceneFrames } from "../core/timing";
import type { Review, TimedScene, Video } from "../core/types";

const schema = z.object({
  requirements: z.array(z.object({ no: z.number().int(), ok: z.boolean(), note: z.string().describe("Karşılanmadıysa nedeni, tek kısa cümle. Karelerden anlaşılamıyorsa bunu yaz. Açıkça karşılandıysa boş.") })),
  defects: z.array(z.object({ scene: z.number().int(), issue: z.string().describe("Tek kısa cümle"), serious: z.boolean().describe("İzleyiciyi yanıltan, okunmayan veya videoyu amatör gösteren kusur") })),
  fix: z.string().describe("Karşılanmayan şart veya ciddi kusur varsa senariste verilecek düzeltme: hangi sahnede ne değişecek. Yoksa boş."),
});

/** Bitmiş videonun her sahnesinden bir kareye bakar; istenen şartları ve göze çarpan kusurları denetler. */
export async function watchVideo(file: string, v: Video, scenes: TimedScene[], usable: string, problems: string[], o: { fixedText: boolean; music: boolean }): Promise<Review & { fix: string }> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "izle-"));
  try {
    const content: Part[] = [];
    let at = 0;
    const shots = scenes.map((s, i) => { const n = sceneFrames(s), t = (at + n * 0.82) / FPS; at += n; return { i, s, t, jpg: path.join(tmp, `${i}.jpg`) }; });
    const first = path.join(tmp, "ilk.jpg");
    await Promise.all([[0.4, first] as const, ...shots.map((x) => [x.t, x.jpg] as const)].map(([t, jpg]) => run("ffmpeg", ["-y", "-v", "error", "-ss", t.toFixed(2), "-i", file, "-frames:v", "1", "-vf", "scale=432:-2", "-q:v", "3", jpg])));
    content.push({ text: `Video: ${v.title}\nToplam ${(at / FPS).toFixed(0)} saniye, ${scenes.length} sahne.\n\nİlk kare (0,4. saniye):` }, { image: first });
    for (const { i, s, jpg } of shots) content.push({ text: `Sahne ${i + 1} (${s.visual}${s.screen_credit ? `, ${s.screen_credit}` : ""}). Söylenen: ${s.narration}` }, { image: jpg });
    content.push({ text: `\nSes: Türkçe seslendirme${o.music ? " ve arka planda kısık müzik" : ", müzik yok"}. Ses efekti (whoosh, bass, vuruş) hiç yok.${scenes.some((s) => s.visual === "gorsel") ? "\nHareket: gorsel sahnelerde kamera, öndeki nesne ve ortamdaki parçacıklar hareket eder; kareler bunun tek anıdır." : ""}\n\nİstenen şartlar:\n${v.requirements.map((r, i) => `${i + 1}. ${r}`).join("\n") || "yok"}\n\nÜretimde bilinen sorunlar:\n${problems.join("\n") || "yok"}\n\nSenaristin kullanabildiği sahne türleri: ${usable}${o.fixedText ? "\nSeslendirmeyi ve ekran yazılarını kanal sahibi hazır verdi; fix alanında bunların değişmesini isteme." : ""}` });
    const r = await askClaude({
      schema, effort: "medium", prompt: content,
      system: `Yayın öncesi son izlemeyi yapan titiz bir video denetçisisin. Yalnızca gördüğün kareye ve söylenen metne dayanırsın.
- Her şart için karar ver. Şart yalnız sesle veya yalnız görüntüyle karşılanabiliyorsa ona göre bak. "Fotoğraflar telifsiz olsun" gibi şartlarda ekrandaki lisans yazısı (CC0, CC BY, Kamu malı) yeterli kanıttır. Müzik ve ses efekti şartlarında "Ses:" satırına bak; olmayan ses istendiyse şart karşılanmamıştır, bunun için fix yazma. Bunların dışında karelerden anlaşılamayan şartı, aksine bir işaret yoksa karşılanmış say ve notta belirt.
- Listede birbiriyle çelişen şart varsa sonra gelen geçerlidir.
- Kusur ararken: kesilmiş veya üst üste binmiş yazı, okunmayan yazı, söylenenle ilgisiz görüntü, yanlış yer veya kişi, boş görünen sahne, yazım hatası. Alt kısımdaki kelime kelime altyazının yarım cümle olması, ekrandaki küçük kaynak yazısı ve alttaki ilerleme çizgisi kusur değildir. Zevk meselesi olan şeyleri yazma; kusur yoksa boş liste döndür.
- fix alanında yalnız senaristin yapabileceği şeyi iste: sahnenin türü, metni, ekran yazısı, arama sözü, harita yerleri. Tasarım veya yazı tipi isteme. Sorunsuz sahnelere dokundurma.`,
    });
    return {
      requirements: v.requirements.map((requirement, i) => { const x = r.requirements.find((k) => k.no === i + 1); return { requirement, ok: x?.ok ?? false, note: x ? x.note : "Denetlenemedi" }; }),
      defects: r.defects.filter((d) => d.serious).map((d) => `Sahne ${d.scene}: ${d.issue}`), fix: r.fix.replace(/\\"/g, '"').trim(),
    };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
