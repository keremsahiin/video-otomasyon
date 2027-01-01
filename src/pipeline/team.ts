import { z } from "zod";
import { askClaude, type Part } from "../providers/claude";
import { VOICES } from "../providers/voice";
import { parts, profile, updateVideo, video } from "../core/db";
import { standing, usedNotes, useStanding, waitingNotes } from "../core/crew";
import { Halt, checkpoint, step } from "../core/trace";
import { normalize, spoken } from "../core/turkish";
import { TemporaryError } from "../core/errors";
import { CRITICS, ENTERS, MOODS, PACES, WORKERS } from "../core/types";
import { LOOKS } from "../../remotion/look";
import { brief, seriesContext } from "./plan";
import { WORDS_PER_SECOND, carry, spokenLength, usableStyles, writeScript } from "./script";
import { WATCH_RULES } from "./watch";
import type { Critic, Draft, Profile, Review, Role, Scene, Script, Team, TeamNote, Video, Worker } from "../core/types";

const ROLES = [...WORKERS, ...CRITICS] as const;
/** Görevler her videoda aynıdır. Bir agent ayrı bir Claude oturumudur; ötekilerin gerekçelerini görmez, yalnız ortak planı ve kendine gelen yorumu görür. */
export const CREW: Record<Role, { name: string; job: string }> = {
  fotograf: { name: "fotoğrafçı", job: "Sahnelerin arkasında duracak telifsiz fotoğrafları bulursun: adı belli yer, kişi ve eserlerin arşiv fotoğrafı, genel sahneler için stok fotoğraf." },
  video: { name: "videocu", job: "Sahnelerin arkasında akacak telifsiz gerçek videoları bulursun." },
  metin: { name: "metin yazarı", job: "Konuyu araştırır, seslendirilecek metni, sahne sırasını, ekran yazılarını ve grafikleri yazarsın." },
  ses: { name: "seslendirme yönetmeni", job: "Metnin bir insanın anlattığı gibi okunmasını sağlarsın: okuyan ses, hız, duraklama, yabancı kelimelerin okunuşu." },
  kurgu: { name: "kurgucu", job: "Sahne geçişlerini, görüntünün değişme hızını, grafik biçimini, müziğin havasını ve ses efektlerini belirlersin." },
  denetci1: { name: "birinci denetçi", job: "Videonun bütününü kontrol edersin; işe kanal sahibinin istediği şartlardan başlarsın." },
  denetci2: { name: "ikinci denetçi", job: "Videonun bütününü birinci denetçiden bağımsız kontrol edersin; işe görünenden, duyulandan ve ölçümlerden başlarsın." },
  izleyici: { name: "izleyici", job: "Telefonda kısa video kaydıran, konuyu bilmeyen sıradan bir izleyicisin. Kaydırıp geçer miydin, nerede sıkıldın, neyi anlamadın; bunu söyler, yapıcı öneri verirsin." },
};
/** Yorumun doğru kişiye gitmesi için: kim neyi gerçekten değiştirebilir. */
const CAN = `Düzeltmeyi yapabilecek kişiler (to):
- metin: seslendirme metni, sahne türü ve sırası, başlık ve ekran yazısı, sayı ve maddeler, kaynak yazısı, harita yerleri, gorsel sahnesinin çizimi
- fotograf: sahnenin arkasındaki fotoğraf
- video: sahnenin arkasındaki video
- ses: okuyan ses, sahnenin okunma hızı, duraklamalar, yanlış okunan kelimenin okunuşu (metni değiştiremez)
- kurgu: sahneye giriş geçişi, görüntünün değişme hızı, grafiğin üç boyutlu sütun veya yatay çubuk olması, müziğin havası, ses efektlerinin açık olması
Yazı tipi, yazıların yeri ve boyu, altyazı, tasarım ve renkler değiştirilemez; bunlar için yorum yazma. Video doğrudan ilk sahneyle açılır, ilk sahnede giriş geçişi yoktur.`;

/** Otuzdan çok çağrının birindeki aksama bütün üretimi başa sarmasın; dolan hak ve kopan internet ise beklenir. */
async function ask<T>(o: Parameters<typeof askClaude<T>>[0]): Promise<T> {
  try { return await askClaude(o); } catch (e) { if (e instanceof TemporaryError || e instanceof Halt) throw e; return await askClaude(o); }
}
const toldNotes = (l: { to: Worker; scene: number; issue: string }[]) => l.map((n) => `- ${CREW[n.to].name}${n.scene ? `, sahne ${n.scene}` : ""}: ${n.issue}`).join("\n");
const persona = (r: Role) => `Türkçe dikey kısa video yapan sekiz kişilik bir ekibin ${CREW[r].name === "izleyici" ? "izleyicisisin" : `üyesisin; görevin: ${CREW[r].name}`}. ${CREW[r].job}`;
const wanted = (v: Video) => `Konu: ${v.topic}\nAçı: ${v.angle}\n${v.requirements.length ? `Kanal sahibinin şartları:\n${v.requirements.map((r, i) => `${i + 1}. ${r}`).join("\n")}\n` : ""}${v.limits.length ? `Yapılamayacağı baştan söylenen istekler: ${v.limits.map((l) => l.requirement).join("; ")}\n` : ""}`;
const length = (ch: Profile, v: Video) => `Süre: ${v.target_seconds ? `tam ${v.target_seconds}` : `${ch.min_seconds}-${ch.max_seconds}`} saniye`;

/** Ekip toplantısı: herkes isteği kendi işi açısından okur, görüşler tek yapım planında birleşir. */
export async function meeting(ch: Profile, v: Video): Promise<NonNullable<Team["plan"]>> {
  const about = `${brief(ch)}${seriesContext(v)}\n${wanted(v)}${length(ch, v)}\nKullanılabilen sahne türleri: ${usableStyles(ch).join(", ")}${v.given.length ? `\nKanal sahibi ${v.given.length} sahnenin metnini hazır verdi; kelimeleri değişmez.` : ""}`;
  const last = v.team?.before, again = last ? `\n\nÖnceki toplantının planı:\n${last.summary}\nKanal sahibi bu planı beğenmedi, sözü önceliklidir:\n<istek>\n${last.text}\n</istek>` : "";
  const views = await Promise.all(ROLES.map(async (by) => {
    const r = await ask({
      agent: by, task: "Toplantıda isteği okuyor", tell: (x) => [x.view, ...x.proposals.map((k) => `- ${k}`), ...x.risks.map((k) => `- Risk: ${k}`)].join("\n"),
      schema: z.object({ view: z.string().describe("İstekten ne anladığın, tek cümle"), proposals: z.array(z.string()).max(4).describe("Kendi işin için bu videoya özel, somut öneriler"), risks: z.array(z.string()).max(3).describe("Kendi işin açısından bu videoda ters gidebilecek şeyler; yoksa boş") }),
      effort: "low", system: `${persona(by)}\nYapım toplantısındasın. Yalnız kendi işin açısından konuş, her videoda geçerli genel sözler söyleme. Olgu ve sayı uydurma.`,
      prompt: `${about}${again}${standing(v.id, by)}\n\nBu videoyu nasıl yapmalıyız?`,
    });
    return { by, view: [r.view, ...r.proposals.map((x) => `- ${x}`), ...r.risks.map((x) => `- Risk: ${x}`)].join("\n") };
  }));
  const plan = await ask({
    agent: "planci", task: "Görüşleri tek plana çeviriyor", tell: (x) => `${x.summary}\n${ROLES.map((r) => `- ${CREW[r].name}: ${x.tasks[r]}`).join("\n")}`,
    schema: z.object({ summary: z.string().describe("Videonun nasıl olacağı, en çok 3 kısa cümle"), tasks: z.object(Object.fromEntries(ROLES.map((r) => [r, z.string().describe(`${CREW[r].name}: bu videoda yapacağı, en çok 3 kısa cümle`)])) as Record<Role, z.ZodString>) }),
    effort: "low",
    system: `Sekiz kişilik bir video ekibinin toplantı notunu tek yapım planına çeviriyorsun. Kanal sahibinin isteği her görüşten önce gelir; isteğe aykırı veya birbiriyle çelişen önerileri ele. Yeni şart, olgu veya sayı ekleme.\n${CAN}`,
    prompt: `${about}${again}\n\nToplantıda söylenenler:\n${views.map((x) => `<gorus kim="${CREW[x.by].name}">\n${x.view}\n</gorus>`).join("\n")}\n\nHer göreve ne yapacağını yaz.`,
  });
  return { ...plan, views };
}
/** Planın metin yazarına giden hâli; görüntü sözlerini de o yazdığı için ötekilerin işini de bilir. */
export const planText = (t: Team) => (t.plan ? `${t.plan.summary}\n${WORKERS.map((r) => `- ${CREW[r].name}: ${t.plan!.tasks[r]}`).join("\n")}\n- izleyicinin beklentisi: ${t.plan.tasks.izleyici}` : "");

const noteSchema = z.object({
  scene: z.number().int().describe("Sahne numarası; yorum bütün videoyaysa 0"), to: z.enum(WORKERS),
  issue: z.string().describe("Sorun veya eksik, tek kısa cümle"), fix: z.string().describe("Ne yapılmalı, tek somut cümle"),
  serious: z.boolean().describe("İzleyiciyi yanıltan, istenen şarta aykırı, okunmayan veya videoyu amatör gösteren kusur"),
});
const clean = (by: TeamNote["by"], l: z.infer<typeof noteSchema>[], scenes: number): TeamNote[] => l.filter((n) => n.issue.trim() && n.scene >= 0 && n.scene <= scenes).map((n) => ({ by, to: n.to, scene: n.scene, issue: n.issue.trim(), fix: n.fix.trim(), serious: n.serious }));
const score = z.number().int().min(1).max(10).describe("Videoyu sonuna kadar izleyip birine gönderme isteğin: 10 kesin, 5 kararsız, 1 hemen geçer");
const listed = (s: Script) => s.scenes.map((x, i) => `Sahne ${i + 1} (${x.visual}): ${JSON.stringify({ seslendirme: x.narration, ekran: x.headline, sayi: x.number_value === null ? undefined : `${x.number_prefix}${x.number_value}${x.number_suffix}`, maddeler: x.items.length ? x.items : undefined, arama: x.search_query || undefined, arkadaki_goruntuler: x.shots?.length ? x.shots.map((k) => `${k.search}: ${k.show}`) : undefined, cizim: x.image_prompt || undefined, harita: x.places?.length ? x.places.map((p) => p.name) : undefined, okunus: x.say && { metin: x.say.text, hiz: x.say.speed, soyle_okunur: x.say.respell.length ? x.say.respell.map((r) => `${r.word}: ${r.as}`) : undefined }, kurgu: x.cut && { ...(i ? { giris: x.cut.enter } : {}), goruntu_hizi: x.cut.pace, grafik: x.cut.chart } })}`).join("\n");

/** 1. taslak: video üretilmeden metin, görüntü listesi, ses ve kurgu planı incelenir. */
export async function reviewPaper(ch: Profile, v: Video, team: Team): Promise<{ notes: TeamNote[]; score: number | null }> {
  const s = v.script!, seconds = spokenLength(s) / WORDS_PER_SECOND;
  const prompt = `${seriesContext(v)}\n${wanted(v)}${length(ch, v)}\n\nYapım planı:\n${planText(team)}\n\nVideonun kağıt üstündeki ilk taslağı:\nBaşlık: ${s.title}\nAçılış yazısı: ${s.hook}\n${listed(s)}\nMüzik: ${s.music}, efekt: ${s.effects === false ? "yok" : "var"}, okuyan ses: ${voiceText(ch, s)}\nSon sahnedeki kaynak yazısı: ${s.source_line || "yok"}\nMetin normal hızda okununca yaklaşık ${seconds.toFixed(0)} saniye tutar. Sahne araları ve okuma hızı istenen süreye kurguda kendiliğinden oturtulur; ${v.target_seconds ? `${Math.round(v.target_seconds * 1.15)} saniyeye kadar` : "aralığın biraz dışındaki"} metin için süre yorumu yazma.${v.notes.length ? `\nBilinen sorunlar:\n${v.notes.map((n) => `- ${n}`).join("\n")}` : ""}${v.given.length ? "\nKanal sahibi sahne metinlerini hazır verdi: kelimelerin değişmesini isteme." : ""}`;
  const system = (r: Critic) => `${persona(r)}
Video henüz üretilmedi; kağıt üstündeki taslağı okuyorsun. Şimdi düzeltmek, video üretildikten sonra düzeltmekten çok daha kolay.
${myTask(team, r)}- Yalnız kağıttan anlaşılan şeylere bak: açılış çarpıcı mı, cümleler konuşur gibi mi, tekrar veya kopukluk var mı, görüntü listesi söyleneni gösteriyor mu, istenen şartlar planda var mı, süre tutuyor mu.
- İstenen şartlar her görüşten önce gelir; onlara aykırı öneri yazma. Metindeki sayıların ve olguların değişmesini isteme, doğruluğu başkası denetledi.
- En önemli en çok ${r === "izleyici" ? 3 : 5} yorumu yaz. Değişiklik olsun diye yorum yazma; iyi olan sahneye dokundurma.
${CAN}${standing(v.id, r)}`;
  const [a, b, c] = await Promise.all([
    ...(["denetci1", "denetci2"] as const).map((r) => ask({ agent: r, task: "Kağıt üstündeki taslağı inceliyor", tell: (x) => toldNotes(x.notes) || "Yorumu yok", schema: z.object({ notes: z.array(noteSchema).max(5) }), effort: "medium", system: system(r), prompt })),
    ask({ agent: "izleyici", task: "Kağıt üstündeki taslağı inceliyor", tell: (x) => `Puan: ${x.score}/10\n${toldNotes(x.notes)}`, schema: z.object({ score, notes: z.array(noteSchema).max(3) }), effort: "low", system: system("izleyici"), prompt }),
  ]);
  for (const r of CRITICS) useStanding(v.id, r);
  const n = s.scenes.length;
  return { notes: [...clean("denetci1", a.notes, n), ...clean("denetci2", b.notes, n), ...clean("izleyici", c.notes, n)], score: (c as { score: number }).score };
}

const state = z.enum(["karsilandi", "eksik", "belirsiz"]);
const checkSchema = z.object({
  requirements: z.array(z.object({
    no: z.number().int(), state, note: z.string().describe("Eksikse nedeni, belirsizse neyin anlaşılamadığı; tek kısa cümle. Karşılandıysa boş."),
    to: z.enum(WORKERS).nullable().describe("Eksikse düzeltebilecek kişi; hiçbiri düzeltemezse veya eksik değilse null"), fix: z.string().describe("Eksikse hangi sahnede ne yapılmalı. Değilse boş"), scene: z.number().int().describe("Eksik olan sahne; bütün videoysa 0"),
  })),
  notes: z.array(noteSchema).max(6).describe("Şartlar dışındaki kusurlar. Şartta yazdığını yineleme"),
});
type Checked = z.infer<typeof checkSchema>;
/** İki denetçinin kararı: biri bile eksik derse eksiktir. Birinin kanıt bulduğunu öteki anlayamadıysa kanıt geçerlidir. */
export function agree(wanted: string[], lists: Checked["requirements"][]): Review["requirements"] {
  return wanted.map((requirement, i) => {
    const said = lists.flatMap((l) => l.filter((x) => x.no === i + 1)), missing = said.find((x) => x.state === "eksik");
    if (missing) return { requirement, ok: false, note: missing.note };
    if (said.some((x) => x.state === "karsilandi")) return { requirement, ok: true, note: "" };
    return { requirement, ok: false, note: said[0]?.note || "Denetlenemedi", state: "belirsiz" as const };
  });
}
/** Bitmiş kurguyu iki denetçi ve izleyici ayrı ayrı izler. `first`: ikinci kurgu zorunlu olduğundan izleyici en az bir iyileştirme söyler. */
export async function reviewCut(v: Video, content: Part[], first: boolean): Promise<{ review: Review; notes: TeamNote[]; score: number | null; absent: string[] }> {
  const common = `Yalnızca gördüğün karelere, söylenen metne ve ölçülenlere dayanırsın.
- İstenen şartlar her görüşten önce gelir; onlara aykırı öneri yazma. Söylenen sayı ve olguların değişmesini isteme.
- İyi olan sahneye dokundurma; her yorum videoyu belirgin biçimde iyileştirmeli.
${CAN}`;
  const answers = await Promise.allSettled([
    ...(["denetci1", "denetci2"] as const).map((r) => ask({ agent: r, task: "Kurgulanmış videoyu izliyor", tell: (x) => [...x.requirements.filter((k) => k.state !== "karsilandi").map((k) => `- ${k.state === "eksik" ? "Eksik" : "Emin olamadı"}: ${v.requirements[k.no - 1] ?? "Şart"}${k.note ? ` (${k.note})` : ""}`), toldNotes(x.notes)].filter(Boolean).join("\n") || "Eksik bulmadı",
      schema: checkSchema, effort: "medium", prompt: content, system: `${persona(r)}\nTitizsin. ${myTask(teamOf(v), r)}${common}\n${WATCH_RULES}\n- notes alanına yalnız gerçek kusurları yaz.${standing(v.id, r)}` })),
    ask({ agent: "izleyici", task: "Kurgulanmış videoyu izliyor", tell: (x) => `Puan: ${x.score}/10\n${toldNotes(x.notes)}`, schema: z.object({ score, notes: z.array(noteSchema).min(first ? 1 : 0).max(3) }), effort: "low", prompt: content, system: `${persona("izleyici")}\n${common}\n- En çok 3 yapıcı yorum yaz${first ? "; en az bir iyileştirme öner" : ", söyleyecek önemli bir şey yoksa boş bırak"}. Şartları tek tek denetlemek senin işin değil.${standing(v.id, "izleyici")}` }),
  ]);
  const late = answers.find((x) => x.status === "rejected" && (x.reason instanceof Halt || x.reason instanceof TemporaryError));
  if (late) throw (late as PromiseRejectedResult).reason;
  const [a, b, c] = answers.map((x) => (x.status === "fulfilled" ? x.value : null)) as [Checked | null, Checked | null, { score: number; notes: Checked["notes"] } | null];
  if (!a && !b) throw (answers[0] as PromiseRejectedResult).reason;
  CRITICS.forEach((r, i) => { if (answers[i].status === "fulfilled") useStanding(v.id, r); });
  const n = Number.MAX_SAFE_INTEGER, lists = [["denetci1", a], ["denetci2", b]] as const, requirements = agree(v.requirements, lists.flatMap(([, x]) => (x ? [x.requirements] : [])));
  const notes = lists.flatMap(([by, x]) => (x ? [
    ...x.requirements.flatMap((r) => (r.state === "eksik" && r.to && r.fix.trim() && v.requirements[r.no - 1] ? [{ by, to: r.to, scene: Math.max(0, r.scene), issue: `${v.requirements[r.no - 1]}: ${r.note}`, fix: r.fix.trim(), serious: true }] : [])),
    ...clean(by, x.notes, n),
  ] : []));
  // İki denetçi aynı sahnede aynı kişiye aynı kusuru ayrı sözle söyler; kusur bir kez sayılır.
  const told = new Set(lists.flatMap(([, x]) => x?.notes ?? []).map((x) => x.issue.trim())), flaws = notes.filter((x) => x.serious && told.has(x.issue));
  const repeated = (x: TeamNote) => x.by === "denetci2" && flaws.some((y) => y.by === "denetci1" && y.scene === x.scene && y.to === x.to);
  return {
    review: { requirements, defects: flaws.filter((x) => !repeated(x)).map((x) => `${x.scene ? `Sahne ${x.scene}: ` : ""}${x.issue}`) },
    notes: [...notes, ...(c ? clean("izleyici", c.notes, n) : [])], score: c?.score ?? null,
    absent: [!a && "1. denetçi", !b && "2. denetçi", !c && "İzleyici"].filter((x): x is string => Boolean(x)),
  };
}

/** Kullanıcının "şunu değiştir" isteğini işin sahiplerine dağıtır. */
export async function assign(v: Video, wish: string): Promise<TeamNote[]> {
  const r = await ask({
    agent: "planci", task: "Değişiklik isteğinizi işin sahiplerine dağıtıyor", tell: (x) => toldNotes(x.notes) || "Kimseye iş çıkmadı",
    schema: z.object({ notes: z.array(noteSchema.omit({ serious: true })).describe("Renk değişikliği kendiliğinden uygulanır, yazma; başka istek yoksa boş liste") }), effort: "low",
    system: `Sekiz kişilik bir video ekibinde, kanal sahibinin hazır video için istediği değişikliği işin sahiplerine dağıtıyorsun. İstenenin hepsini dağıt, istenmeyen hiçbir şey ekleme. Renkler istekten kendiliğinden alınır, kimseye verilmez; süre değişecekse metin yazarına ver. issue alanına kanal sahibinin sözünü, fix alanına o kişinin yapacağını yaz.\n${CAN}`,
    prompt: `Hazır video:\n${listed(v.script!)}\n\nKanal sahibinin istediği değişiklik:\n<istek>\n${wish}\n</istek>`,
  });
  return clean("siz", r.notes.map((n) => ({ ...n, serious: true })), v.script!.scenes.length);
}

/** Plandaki görev; kullanıcı plan onayında düzeltmiş olabilir. */
const myTask = (t: Team, r: Critic) => (t.plan?.tasks[r] ? `Yapım planındaki işin: ${t.plan.tasks[r]}\n` : "");
const noteLines = (l: TeamNote[]) => l.map((n) => `- ${n.scene ? `Sahne ${n.scene}` : "Bütün video"}: ${n.issue}${n.fix ? ` Yapılacak: ${n.fix}` : ""}`).join("\n");
const voiceText = (ch: Profile, s: Script) => (ch.voice_provider === "elevenlabs" ? "ElevenLabs" : `${s.voice ?? ch.voice_name} (${VOICES[s.voice ?? ch.voice_name]?.about ?? ""})`);
/** Yorum bütün videoyaysa her sahne, değilse yalnız sözü geçen sahneler. Yorum yoksa kararı olmayanlar. */
const targets = (s: Script, notes: TeamNote[], empty: (x: Scene) => boolean) => s.scenes.flatMap((x, i) => (notes.length ? notes.some((n) => !n.scene || n.scene === i + 1) : empty(x)) ? [i] : []);

/** Yönetmen kelimelere dokunamaz; yalnız noktalamayı değiştirdiyse okunuşu kabul edilir. */
export const sameWords = (a: string, b: string) => normalize(spoken(a)) === normalize(spoken(b));
/** Seslendirme yönetmeni: okuyan ses ve her cümlenin okunuşu. */
export async function directVoice(ch: Profile, v: Video, s: Script, notes: TeamNote[], task: string): Promise<void> {
  const at = targets(s, notes, (x) => !x.say), local = ch.voice_provider === "yerel";
  if (!at.length) return;
  const before = v.series_id ? parts(v.series_id).filter((x) => x.id !== v.id && x.script?.voice).at(-1)?.script?.voice : undefined;
  const r = await ask({
    agent: "ses", task: notes.length ? "Okunuşu yorumlara göre düzeltiyor" : "Okuyan sesi ve okunuşu seçiyor",
    tell: (x) => [`Ses: ${local ? `${x.voice} (${VOICES[x.voice]?.about ?? ""})` : "ElevenLabs"}`, ...x.scenes.map((k) => `- Sahne ${k.scene}: hız ${k.speed}, "${k.text}"${k.respell.length ? ` (${k.respell.map((q) => `${q.word}: ${q.as}`).join(", ")})` : ""}`)].join("\n"),
    schema: z.object({
      voice: z.enum(Object.keys(VOICES) as [string]),
      scenes: z.array(z.object({
        scene: z.number().int(), text: z.string().describe("Cümlenin okunacak hâli: kelimeler harfi harfine aynı, yalnız virgül, nokta, üç nokta, soru ve ünlem işareti değişebilir"),
        speed: z.number().describe("0,9 ağır, 1 olağan, 1,15 hızlı"),
        respell: z.array(z.object({ word: z.string().describe("Metindeki tek kelime"), as: z.string().describe("Türkçe okunuşu, yalnız harfler (ör. Bayern: bayern, Munich: münih)") })).max(4).describe("Yalnız Türkçe okununca yanlış çıkacak yabancı kelimeler; yoksa boş"),
      })),
    }),
    effort: "low",
    system: `${persona("ses")}
Sesi bir konuşma modeli okur; duyamazsın, ölçümlere ve deneyime dayanırsın.
- İnsan gibi anlatım tekdüze değildir: merak uyandıran cümle biraz ağır, sıralama ve heyecan biraz hızlı okunur. Hızı sahneden sahneye en çok 0,1 değiştir.
- Virgül kısa, üç nokta uzun durak yaptırır (toplam 0,5 saniye kadar). Durağı yalnız anlamın istediği yere koy: önemli sayıdan veya sürprizden hemen önce. Her cümleye koyma, süre uzar.
- Metnin kelimelerini değiştirme, ekleme, çıkarma. Sayıları olduğu gibi bırak.
${notes.length && s.voice ? "- Gelen yorum sesin kendisini değiştirmeyi istemiyorsa şimdiki sesi yaz.\n" : ""}- Ses seçimi: ${local ? `${Object.entries(VOICES).map(([k, x]) => `${k} (${x.about}, ${x.hz} Hz, canlılık ${x.range})`).join("; ")}. İstekte ses tarif edildiyse ona uyanı, edilmediyse konunun havasına uyanı seç. "Tok" ses 110 Hz'in altıdır.${before ? ` Serinin önceki bölümünü ${before} okudu; istek başka bir şey demiyorsa aynı ses kalsın.` : ""}` : "ses sabittir, M1 yaz."}`,
    prompt: `${wanted(v)}${length(ch, v)}\nYapım planındaki işin: ${task || "yok"}\nŞimdiki ses: ${voiceText(ch, s)}\n\nBütün metin:\n${s.scenes.map((x, i) => `${i + 1}. ${x.narration}${x.say ? ` (şimdiki okunuş: "${x.say.text}", hız ${x.say.speed})` : ""}`).join("\n")}\n${notes.length ? `\nSana gelen yorumlar:\n${noteLines(notes)}\n` : ""}\nŞu sahneler için karar ver: ${at.map((i) => i + 1).join(", ")}.`,
  });
  if (local && (notes.length || !s.voice)) s.voice = r.voice;
  for (const i of at) {
    const x = s.scenes[i], d = r.scenes.find((k) => k.scene === i + 1), words = new Set(x.narration.split(/\s+/).map((w) => normalize(w.replace(/['’].*$/u, ""))));
    x.say = {
      text: d && sameWords(d.text, x.narration) ? d.text.trim() : x.narration, speed: Math.round(Math.min(1.15, Math.max(0.9, d?.speed || 1)) * 100) / 100,
      respell: (d?.respell ?? []).filter((k) => words.has(normalize(k.word)) && /^[\p{L} ]{1,40}$/u.test(k.as) && !/\d/.test(k.word)), ...(notes.length ? { take: (x.say?.take ?? 0) + 1 } : {}),
    };
  }
}

/** Kurgucu: geçiş, çekim sıklığı, grafik biçimi, müzik ve efekt. */
export async function directCut(ch: Profile, v: Video, s: Script, notes: TeamNote[], task: string): Promise<void> {
  const at = targets(s, notes, (x) => !x.cut);
  if (!at.length) return;
  const r = await ask({
    agent: "kurgu", task: notes.length ? "Kurguyu yorumlara göre düzeltiyor" : "Geçişleri ve müziği seçiyor",
    tell: (x) => [`Müzik: ${x.music}, efekt: ${x.effects ? "var" : "yok"}`, ...x.scenes.map((k) => `- Sahne ${k.scene}: giriş ${k.enter}, görüntü hızı ${k.pace}${k.chart ? `, grafik ${k.chart}` : ""}`)].join("\n"),
    schema: z.object({
      music: z.enum(MOODS), effects: z.boolean(),
      scenes: z.array(z.object({ scene: z.number().int(), enter: z.enum(ENTERS), pace: z.enum(PACES), chart: z.enum(["sutun", "cubuk"]).nullable().describe("Yalnız cubuk_grafik sahnesinde; ötekilerde null") })),
    }),
    effort: "low",
    system: `${persona("kurgu")}
- enter, sahneye giriş: yukari (aşağıdan yükselir), perde (yandan açılır), itme (yandan iter, en sert), yakinlas (büyükten küçülür, vurucu), solma (yumuşak). "${ch.theme}" tasarımına en çok şunlar yakışır: ${[...new Set(LOOKS[ch.theme].enters)].join(", ")}. Art arda aynı geçişi ikiden çok kullanma; vurucu geçişi önemli ana sakla. İlk sahnede geçiş görünmez.
- pace, arkadaki görüntünün değişme hızı: hizli (2 saniyede bir), normal (2-3 saniyede bir), sakin (4 saniyede bir). Şart bir hız söylüyorsa ona uy.
- chart: sutun üç boyutludur ve en çok 5 maddede çalışır; 5 maddede yazılar kısa olmalı. cubuk yataydır, uzun adlara uygundur. Şart üç boyutlu grafik istiyorsa sutun.
- music, müziğin havası: epik, enerjik, merak, sakin.${notes.length ? " Yorum müzik veya efektle ilgili değilse şimdikini koru." : ""} Kanal sahibi müzik istemediyse yok kalır; istekte tarif varsa ona uy.`,
    prompt: `${wanted(v)}${length(ch, v)}\nYapım planındaki işin: ${task || "yok"}\n\nVideonun son hâli:\n${listed(s)}\nMüzik: ${s.music ?? "merak"}, efekt: ${s.effects === false ? "yok" : "var"}\n${notes.length ? `\nSana gelen yorumlar:\n${noteLines(notes)}\n` : ""}\nŞu sahneler için karar ver: ${at.map((i) => i + 1).join(", ")}.`,
  });
  // Müziği ve efekti kapatan, istekten okuyan senaristtir; kurgucu kapalıyı ancak yorum gelince açar.
  if (notes.length || s.music !== "yok") s.music = r.music;
  if (notes.length || s.effects !== false) s.effects = r.effects;
  for (const i of at) {
    const x = s.scenes[i], d = r.scenes.find((k) => k.scene === i + 1), chart = x.visual === "cubuk_grafik" && d?.chart && (d.chart === "cubuk" || x.items.length <= 5) ? d.chart : undefined;
    if (d) x.cut = { enter: d.enter, pace: d.pace, ...(chart ? { chart } : {}) };
  }
}

/** Fotoğrafçı veya videocu, beğenilmeyen görüntünün yerine ne arayacağını söyler. Bırakılan görüntü aynı videoda bir daha seçilmez. */
export async function searchAgain(role: "fotograf" | "video", v: Video, s: Script, notes: TeamNote[], task: string): Promise<boolean> {
  const at = targets(s, notes, () => false).filter((i) => !["harita", "gorsel"].includes(s.scenes[i].visual));
  if (!at.length) return false;
  const r = await ask({
    agent: role, task: "Beğenilmeyen görüntünün yerine yenisini arıyor", tell: (x) => x.changes.map((c) => `- Sahne ${c.scene}: ${c.search}`).join("\n") || "Değiştirecek görüntü bulmadı",
    schema: z.object({ changes: z.array(z.object({
      scene: z.number().int(), shot: z.number().int().describe("Sahnenin kaçıncı görüntüsü; sahnenin ana araması için 0"),
      search: z.string().describe("Yeni arama: stokta 2-4 kelimelik somut İngilizce söz; foto sahnesinin ana aramasında aynı yerin veya kişinin özel adı"), show: z.string().describe("Karede görülmesi ve görülmemesi gereken, tek İngilizce cümle"),
    })) }),
    effort: "low",
    system: `${persona(role)}\nBir görüntü beğenilmedi; yerine ne aranacağını söylüyorsun. Yalnız yorumda sözü geçen görüntüleri değiştir. Aynı aramayı başka sözle yineleme: görülen şeyi değiştir. Telifsiz arşivlerde marka, kulüp, turnuva ve yaşayan kişi yoktur. Futbol için 'soccer' yaz.`,
    prompt: `${wanted(v)}Yapım planındaki işin: ${task || "yok"}\n\n${at.map((i) => { const x = s.scenes[i]; return `Sahne ${i + 1} (${x.visual}): ${x.narration}\n${x.visual === "foto" || x.visual === "stok" ? `0. ana arama: ${x.search_query}\n` : ""}${(x.shots ?? []).map((k, n) => `${n + 1}. ${k.search}: ${k.show}`).join("\n")}`; }).join("\n\n")}\n\nSana gelen yorumlar:\n${noteLines(notes)}`,
  });
  let changed = false;
  for (const c of r.changes) {
    const x = at.includes(c.scene - 1) ? s.scenes[c.scene - 1] : null, search = c.search.trim();
    if (!x || !search) continue;
    if (c.shot === 0 && (x.visual === "foto" || x.visual === "stok")) { x.search_query = search; x.take = (x.take ?? 0) + 1; changed = true; }
    const k = x.shots?.[c.shot - 1];
    if (k) { x.shots![c.shot - 1] = { search, show: c.show.trim() || k.show, take: (k.take ?? 0) + 1 }; changed = true; }
  }
  return changed;
}

/** Yorumları sahiplerine yaptırır. Metin en son yenilenir: sahne numaraları o ana kadar yorumlardakiyle aynı kalır. */
export async function applyNotes(ch: Profile, v: Video, team: Team): Promise<{ script: Script; rewritten: string[] | null; done: Set<Worker> }> {
  let s = structuredClone(v.script!), rewritten: string[] | null = null;
  const of = (w: Worker) => team.todo.filter((n) => n.to === w), task = (w: Worker) => team.plan?.tasks[w] ?? "", done = new Set<Worker>();
  const jobs: [Worker, () => Promise<unknown>][] = [
    ["fotograf", () => searchAgain("fotograf", v, s, of("fotograf"), task("fotograf"))], ["video", () => searchAgain("video", v, s, of("video"), task("video"))],
    ["ses", () => directVoice(ch, v, s, of("ses"), task("ses"))], ["kurgu", () => directCut(ch, v, s, of("kurgu"), task("kurgu"))],
  ];
  await Promise.all(jobs.filter(([w]) => of(w).length).map(async ([w, job]) => { if ((await job()) !== false) done.add(w); }));
  if (of("metin").length) {
    const r = await writeScript(ch, { ...v, script: s, revision: noteLines(of("metin")) }, planText(team));
    s = carry(s, r.script);
    rewritten = r.notes;
    done.add("metin");
  }
  return { script: s, rewritten, done };
}

const EMPTY: Team = { plan: null, drafts: [], todo: [], from: 0, changing: false, best: null };
export const teamOf = (v: Video): Team => v.team ?? EMPTY;
const same = (a: TeamNote, b: TeamNote) => a.by === b.by && a.to === b.to && a.scene === b.scene && a.issue === b.issue;
/** Bir taslağın yorumlarının yapılıp yapılmadığını işler. */
export const mark = (drafts: Draft[], no: number, notes: TeamNote[], done: (n: TeamNote) => boolean): Draft[] =>
  drafts.map((d) => (d.no !== no ? d : { ...d, notes: d.notes.map((n) => (notes.some((t) => same(t, n)) ? { ...n, done: done(n) } : n)) }));
/** Ekipten önce yapılmış videoda kullanıcı değişiklik isteyince, istemediği ses ve geçişler olduğu gibi kalır. */
const settled = (ch: Profile, id: number, s: Script): Script => (s.voice ? s : { ...s, voice: ch.voice_name, scenes: s.scenes.map((x, i) => ({
  ...x, say: x.say ?? { text: x.narration, speed: 1, respell: [] }, cut: x.cut ?? { enter: LOOKS[ch.theme].enters[(id + i) % LOOKS[ch.theme].enters.length], pace: "normal" as const },
})) });
type Write = (ch: Profile, v: Video, plan: string) => Promise<void>;

/** Kurguya kadar olan ekip işi: toplantı, metin, ses ve kurgu planı, kağıt üstü inceleme, sıradaki düzeltmeler.
 *  Her adım kaydedilir; yarıda kalan üretim aynı adımdan sürer. */
export async function prepare(id: number, o: { write: Write; change: (v: Video) => Promise<void>; texts: (script: Script, notes: string[]) => Partial<Video> }): Promise<void> {
  let v = video(id)!, team = teamOf(v);
  const keep = (t: Partial<Team>, more: Partial<Video> = {}) => { checkpoint(); team = { ...team, ...t }; updateVideo(id, { team, ...more }); v = video(id)!; };
  // Bitmiş videoya yazılan not da yeni bir değişiklik turudur; yalnız notun sahibi çalışır.
  const mine = v.script && v.file && !v.step && !v.revision ? waitingNotes(v) : [];
  if (v.script && (v.revision || mine.length)) {
    step(id, "senaryo");
    let notes = mine;
    if (v.revision) { await o.change(v); v = video(id)!; notes = await assign(v, v.revision!); }
    keep({ todo: notes, from: 0, changing: true, best: null, drafts: [{ no: 0, kind: "istek", score: null, missing: 0, notes }] }, { revision: null, script: settled(profile(v), id, v.script!) });
  }
  if (!v.script) {
    if (!team.plan) { step(id, "toplanti"); const plan = await meeting(profile(v), v); keep({ plan, before: undefined }); }
    if (profile(v).plan_approval && !team.approved) throw new Halt("plan_bekliyor");
    step(id, "senaryo");
    const own = waitingNotes(v).filter((n) => n.to === "metin");
    await o.write(profile(v), v, `${planText(team)}${own.length ? `\nKanal sahibinin metin yazarına notu (önceliklidir):\n${noteLines(own)}` : ""}`);
    usedNotes(own.map((n) => n.note));
    v = video(id)!;
  }
  for (;;) {
    const ch = profile(v), fresh = waitingNotes(v);
    if (fresh.length) keep({ todo: [...team.todo, ...fresh] });
    if (team.todo.length) {
      step(id, "senaryo");
      const r = await applyNotes(ch, v, team);
      usedNotes(team.todo.map((n) => n.note));
      keep({ todo: [], drafts: mark(team.drafts, team.from, team.todo, (n) => r.done.has(n.to)) }, { ...(r.rewritten ? o.texts(r.script, r.rewritten) : {}), script: r.script });
    }
    // Yeni veya metni değişen sahnelerin ses ve kurgu kararı.
    const s = structuredClone(v.script!);
    if (s.scenes.some((x) => !x.say || !x.cut)) {
      step(id, "senaryo");
      await Promise.all([directVoice(ch, v, s, [], team.plan?.tasks.ses ?? ""), directCut(ch, v, s, [], team.plan?.tasks.kurgu ?? "")]);
      keep({}, { script: s });
    }
    if (team.drafts.length) return;
    step(id, "inceleme");
    const r = await reviewPaper(ch, v, team);
    keep({ todo: r.notes, from: 1, drafts: [{ no: 1, kind: "kagit", score: r.score, missing: r.notes.filter((n) => n.serious).length, notes: r.notes }] });
  }
}
