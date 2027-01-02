import { z } from "zod";
import { askClaude } from "../providers/claude";
import { answered, lastMessages, learn, lessons, unanswered, unansweredBecause } from "../core/chat";
import { OPEN, isWorker, noteAgent } from "../core/crew";
import { channel, db, log, updateVideo, video } from "../core/db";
import { TemporaryError, UserError } from "../core/errors";
import { PEOPLE, nameOf } from "../core/people";
import { post } from "../core/trace";
import { type Agent, CRITICS, type Message, type Role, STEPS, type Video, WORKERS } from "../core/types";
import { CAN, CREW, MANNER, around, talk } from "./team";

const ROLES = [...WORKERS, ...CRITICS] as const;
const person = (r: Role) => `- ${r}: ${nameOf(r)}, ${CREW[r].name}. ${PEOPLE[r]!.style}`;
const line = (m: Message) => `${m.by_agent === "siz" ? "Kanal sahibi" : nameOf(m.by_agent) ?? m.by_agent}${m.to_agent ? ` (${m.to_agent === "siz" ? "kanal sahibine" : `${nameOf(m.to_agent)} için`})` : ""}: ${m.text}`;
const STATE: Partial<Record<Video["status"], string>> = {
  sirada: "üretilmeyi bekliyor", uretiliyor: "şu an üretiliyor", durduruldu: "üretimi kanal sahibi durdurdu", plan_bekliyor: "yapım planı kanal sahibinin onayını bekliyor", onay_bekliyor: "hazır, kanal sahibinin onayını bekliyor", hata: "üretimi hatayla durdu",
  onaylandi: "onaylandı, paylaşılmayı bekliyor", yayinda: "yayınlandı", reddedildi: "kanal sahibi reddetti",
};

/** Kullanıcının ekip sohbetine yazdığı söze ilgili agent cevap verir; değişiklik isteniyorsa işin sahibine verir. */
export async function chatNext(): Promise<boolean> {
  const m = unanswered(), v = m && video(m.video_id);
  if (!m || !v) return false;
  try {
    const open = OPEN.includes(v.status), ready = v.status === "onay_bekliyor", asked = m.to_agent && m.to_agent !== "siz" ? (m.to_agent as Role) : null;
    const r = await askClaude({
      agent: "planci", task: "", reply: true, effort: "low",
      schema: z.object({
        replies: z.array(z.object({ by: z.enum(ROLES), say: talk("kanal sahibine cevabın") })).min(1).max(2).describe("Cevabı en iyi bilen kişi; iki kişi ancak ikisinin de söyleyeceği ayrıysa"),
        changes: z.array(z.object({ to: z.enum(ready ? WORKERS : ROLES), scene: z.number().int().describe("Sahne numarası; bütün videoysa veya sahneler yazılmadıysa 0"), text: z.string().describe("Kanal sahibinin o kişiden istediği, kendi sözüne en yakın hâliyle") })).max(5).describe("Yalnız açıkça istenen değişiklik; soru, övgü veya sohbetse boş"),
      }),
      system: `Türkçe kısa video yapan bir ekibin sohbet grubusun. Kanal sahibi gruba yazdı; ilgili ekip üyesinin ağzından cevap ver.
${ROLES.map(person).join("\n")}
${MANNER}
- Yalnız aşağıda yazanlara dayan: bilmediğini bilmediğini söyle, yapılmamış işi yapıldı gösterme.
- Yalnız aşağıdaki kişilerin yapabildiği değişikliğin sözünü ver. İstenen yapılamıyorsa bunu söyle ve yapılabilecek en yakın şeyi öner.
- ${!open ? "Ekip bu videoda artık çalışmıyor; değişiklik isteniyorsa bunun artık yapılamayacağını söyle ve changes alanını boş bırak." : ready ? "Video hazır. Değişiklik isteniyorsa ne yapılacağını söyle ve changes alanına yaz; kanal sahibi düğmeyle onaylayınca başlanacak." : "Değişiklik isteniyorsa changes alanına yaz; sıradaki taslakta uygulanacak. Cevabında bunu söyle, hemen yapıldı deme."}
${asked ? `- Kanal sahibi ${nameOf(asked)} adlı kişiye yazdı; cevabı o versin.\n` : ""}${CAN}`,
      prompt: `${around(v.id)}\nVideonun durumu: ${STATE[v.status]}${v.step ? `, ${STEPS.indexOf(v.step) + 1}. adım (${v.step})` : ""}${v.review ? `\nSon denetim: ${v.review.requirements.filter((x) => !x.ok).map((x) => `${x.requirement}: ${x.note}`).concat(v.review.defects).join("; ") || "eksik yok"}` : ""}${v.script?.sources.length ? `\nVideodaki bilgilerin kaynakları:\n${v.script.sources.map((x) => `- ${x.claim}: ${x.url}`).join("\n")}` : ""}\n\nSohbetin son bölümü:\n${lastMessages(v.id, 30).filter((x) => x.id !== m.id).map(line).join("\n") || "(henüz söz yok)"}\n\nKanal sahibinin yeni sözü:\n<soz>\n${m.text}\n</soz>`,
    });
    // Yanıt gelene kadar video onaylanmış veya üretime dönmüş olabilir.
    const now = video(v.id)!, scenes = now.script?.scenes.length ?? 0;
    const changes = (OPEN.includes(now.status) ? r.changes : []).filter((c) => c.text.trim()).map((c) => ({ to: c.to as Role, text: c.text.trim(), scene: c.scene > 0 && c.scene <= scenes ? c.scene : 0 }));
    const wait = now.status === "onay_bekliyor", proposed = wait ? changes.filter((c) => isWorker(c.to)) : [];
    const said = r.replies.filter((x) => x.say.trim());
    if (asked && said.length && !said.some((x) => x.by === asked)) said[0].by = asked;
    // Öneri ve düğmesi, işi yapacak kişinin sözünün altında durur.
    const owner = Math.max(0, said.findIndex((x) => proposed.some((c) => c.to === x.by)));
    said.forEach((x, i) => post(v.id, { by_agent: x.by, to_agent: "siz", kind: "cevap", text: x.say, reply_to: m.id, ...(i === owner ? { changes: proposed } : {}) }));
    if (!wait) for (const c of changes) try { noteAgent(v.id, c.to, c.scene, c.text); } catch (e) { if (!(e instanceof UserError)) throw e; post(v.id, { by_agent: c.to, to_agent: "siz", kind: "cevap", text: `Bunu işe ekleyemedim: ${e.message}`, reply_to: m.id }); }
    answered(m.id);
  } catch (e) { unansweredBecause(m, (e as Error).message, e instanceof TemporaryError); }
  return true;
}

let rest = 0;
/** Sonuçlanan videodan ders: kullanıcının kararı, istediği değişiklikler ve ekibin kendi yorumları her agent'a en çok bir ders bırakır. */
export async function learnNext(): Promise<boolean> {
  if (Date.now() < rest) return false;
  const row = db().prepare("SELECT id, learned FROM videos WHERE learned <= 0 AND team IS NOT NULL AND status IN ('onaylandi', 'yayinda', 'reddedildi') ORDER BY id LIMIT 1").get() as { id: number; learned: number } | undefined;
  const v = row && video(row.id);
  if (!row || !v) return false;
  const mark = (learned: number) => updateVideo(v.id, { learned } as object);
  if (!channel(v.channel_id).team || !v.team?.drafts.length) { mark(1); return false; }
  const own = lessons(v.channel_id), asked = db().prepare("SELECT task, result FROM agent_runs WHERE video_id = ? AND agent = 'siz' AND result <> '' ORDER BY id").all(v.id) as { task: string; result: string }[];
  const wishes = lastMessages(v.id, 200).filter((m) => m.by_agent === "siz").map((m) => m.text);
  try {
    const r = await askClaude({
      agent: "planci", task: "", effort: "low",
      schema: z.object({ lessons: z.array(z.object({
        agent: z.enum(ROLES), text: z.string().describe("Sonraki videolarda uyulacak, kendi işine dair tek kısa cümle"), replaces: z.number().int().describe("Aynı konudaki eski dersin numarası; yoksa 0"),
        say: talk("bundan ne öğrendiğin"),
      })).describe("Kişi başına en çok bir ders; ders çıkmayan kişiyi yazma") }),
      system: `Bir kısa video ekibinin iş sonu değerlendirmesini yapıyorsun. Biten videoya bakıp işi yapan kişilerin kendine çıkaracağı dersi yazıyorsun.
${ROLES.map(person).join("\n")}
${MANNER}
- En değerli kaynak kanal sahibinin sözleri ve kararıdır; sonra denetçilerin yinelenen veya sonradan haklı çıkan yorumları.
- Ders başka konulu videolarda da işe yaramalı ve kanıtı burada olmalı. Yalnız bu videonun konusuna ait olanı, herkesin bildiğini ve eldeki dersin aynısını yazma. Hiç ders çıkmaması olağandır.
- Ders bir iş alışkanlığıdır; olgu, sayı, yasak konu veya kanal sahibinin söylemediği bir tercih uydurma.
${CAN}`,
      prompt: `${around(v.id)}\nKanal sahibinin kararı: ${STATE[v.status]}\n${asked.length || wishes.length ? `Kanal sahibinin üretim boyunca söyledikleri:\n${[...asked.map((x) => `${x.task}: ${x.result}`), ...wishes].map((x) => `- ${x}`).join("\n")}\n` : "Kanal sahibi değişiklik istemedi.\n"}\nTaslaklar ve yorumlar:\n${v.team.drafts.map((d) => `${d.no}. taslak${d.score ? `, izleyici puanı ${d.score}/10` : ""}\n${d.notes.map((n) => `- ${nameOf(n.by as Agent) ?? "Kanal sahibi veya ölçüm"} > ${nameOf(n.to)}: ${n.issue}${n.settled === "vazgecti" ? " (itiraz üzerine vazgeçti)" : n.done ? " (yapıldı)" : " (yapılmadı)"}`).join("\n")}`).join("\n")}\n\nEldeki dersler:\n${own.map((x) => `${x.id}. ${nameOf(x.agent)}: ${x.text}`).join("\n") || "(henüz yok)"}`,
    });
    const seen = new Set<Role>();
    for (const x of r.lessons) {
      if (seen.has(x.agent) || !x.text.trim()) continue;
      seen.add(x.agent);
      learn(v.channel_id, v.id, x.agent, x.text.trim(), x.replaces);
      post(v.id, { by_agent: x.agent, kind: "ders", text: x.say.trim() || x.text.trim() });
    }
    mark(1);
    if (seen.size) log("bilgi", `Ekip bu videodan ${seen.size} ders çıkardı`, v.id);
  } catch (e) {
    // Dolan hak videonun suçu değildir; başka hatada üç denemeden sonra bu videodan ders çıkarılmaz.
    if (e instanceof TemporaryError) rest = Date.now() + 30 * 60_000; else mark(row.learned <= -2 ? 1 : row.learned - 1);
  }
  return true;
}
