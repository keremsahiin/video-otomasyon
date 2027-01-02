import fs from "node:fs";
import path from "node:path";
import { channel, log, profile, series, updateVideo, video } from "../core/db";
import { usedNotes, waitingNotes } from "../core/crew";
import { remembers } from "../core/chat";
import { HEAVY, TOPIC } from "../core/gate";
import { Halt, checkpoint, step, stopSignal, together, work } from "../core/trace";
import { ROOT, videoDir } from "../core/paths";
import { MAX_STRETCH, VOICES, speak, squeeze, type Spoken } from "../providers/voice";
import { CODEX, codexBusy } from "../providers/codex";
import { TemporaryError } from "../core/errors";
import { notify } from "../core/notify";
import { run } from "../core/run";
import { FPS, MAX_PACE, type Plan, chartOf, paceFor, schedule } from "../core/timing";
import { approve } from "../publish/schedule";
import { allSpoken } from "./given";
import { PART_WISH, cleanTags, readOne } from "./plan";
import { type Help, WORDS_PER_SECOND, pickTopic, carry, spokenLength, usableStyles, writeScript } from "./script";
import { type Round, addVisuals, hash } from "./footage";
import { pickMusic, renderVideo, type Sound } from "./render";
import { checkVideo, type Quality } from "./quality";
import { watchVideo, watched, type Watched } from "./watch";
import { mark, prepare, reviewCut, teamOf } from "./team";
import { type Draft, type Profile, type Review, type Script, type Team, type TeamNote, type TimedScene, type Video, draftNo } from "../core/types";

export const MAX_REPAIRS = 3;
/** Ekipte kağıt üstü taslaktan ve ilk kurgudan sonra en çok bu kadar kurgu daha yapılır; ilki her yeni videoda zorunludur. */
export const TEAM_ROUNDS = 2;

/** Bir videoyu baştan sona üretir. Ara dosyalar içeriğe göre adlandırılır: yarıda kalan üretim
 *  kaldığı yerden sürer, "şunu değiştir" isteğinde yalnız değişen sahneler yeniden üretilir. */
export async function produce(id: number): Promise<void> {
  let v = video(id);
  if (!v) return;
  let ch = profile(v);
  const dir = videoDir(id);

  if (!v.topic || !v.angle) {
    step(id, "fikir");
    if (v.topic) {
      const r = await readOne(ch, v.wish || v.topic);
      updateVideo(id, { wish: v.wish || v.topic, topic: r.topic || v.topic, angle: r.angle || "Konunun en şaşırtıcı yanı", given: r.given, min_seconds: r.min_seconds, max_seconds: r.max_seconds, target_seconds: r.target_seconds, palette: r.palette, limits: r.limits,
        requirements: [...new Set([...v.requirements.filter((x) => !x.startsWith(PART_WISH)), ...r.requirements])] });
    } else {
      await TOPIC.run(async () => {
        const t = await pickTopic(ch, v!);
        updateVideo(id, t);
        log("bilgi", `Konu seçildi: ${t.topic}`, id);
      }, stopSignal());
    }
    v = video(id)!;
    ch = profile(v);
  }

  if (ch.team) await prepare(id, { write: writeFirst, change: readChange, early: (v, s, at) => ahead(profile(v), v, s, dir, at), texts });
  else if (!v.script || v.revision) {
    step(id, "senaryo");
    if (v.revision && v.script) { await readChange(v); v = video(id)!; }
    await writeFirst(profile(v), v, "");
  }
  v = video(id)!;
  ch = profile(v);
  const team: Team | null = ch.team ? teamOf(v) : null;
  const script = v.script!;
  const notes = v.notes.filter((n) => !n.startsWith("Üretim:"));

  // Ses okunurken görseller hazırlanır. Sahnelerin süresi metinden hesaplanır; süresi yetmeyen çekim ses bitince tamamlanır.
  step(id, "ses");
  const fixed = allSpoken(v.given), crew = team && crewBrief(v, team), round: Round = { failed: new Map() };
  const [{ voices, plan }] = await together([readAloud(script, () => timedVoices(ch, v!, script, dir, fixed)), sketch(ch, v, script, dir, round)]);

  step(id, "gorseller");
  const scenes = timed(script, plan, voices);
  await addVisuals(ch, dir, scenes, script, notes, crew, { failed: round.failed });

  step(id, "kurgu");
  const { sound, final, thumb } = await work({ agent: "kurgu", wait: true, task: "Videoyu kurguluyor", tell: () => `${(Math.max(...scenes.map((s) => s.from + s.frames)) / FPS).toFixed(1)} saniyelik video hazır` }, (w) => HEAVY.run(async () => {
    w.start();
    w.act("Müziği ve efektleri hazırlıyor");
    const sound = await makeSound(id, ch, script, scenes, dir);
    return { sound, ...(await renderVideo(
    { scenes, hook: script.hook, accent: ch.accent, theme: ch.theme, seed: id, channel: ch.name, palette: v.palette, source: script.source_line?.trim() ?? "" }, sound, dir, w)) };
  }, w.signal));
  for (const f of MADE_SOUNDS) fs.rmSync(path.join(dir, f), { force: true });

  step(id, "kontrol");
  const q = await work({ agent: "olcum", task: "Süreyi, sesi ve görüntüyü ölçüyor", tell: (r) => [`${r.duration.toFixed(1)} sn, ${r.size}, saniyede ${r.fps} kare`, ...r.errors.map((e) => `- Sorun: ${e}`), ...r.warnings.map((e) => `- ${e}`)].join("\n") }, () => checkVideo(final, ch, script.scenes.map((s, i) => ({ text: s.narration, heard: voices[i].heard })), fixed, v!.target_seconds));
  let review: Review | null = null, fix = "", score: number | null = null;
  const wishes: TeamNote[] = [], usable = usableStyles(ch).join(", "), known = notes.filter((n) => n.startsWith("Üretim:"));
  const seen: Watched = { fixedText: v.given.length > 0, facts: facts(ch, v, script, scenes, voices, sound, q), request: v.wish || (v.series_id ? series(v.series_id)?.request : "") || "" };
  const must = team && !team.changing ? 1 : 0;
  try {
    if (team) {
      const r = await watched(final, v, scenes, usable, known, seen, (content) => reviewCut(v!, content, v!.repaired < must));
      review = r.review; score = r.score; wishes.push(...r.notes);
      if (r.absent.length) notes.push(`Üretim: ${r.absent.join(" ve ")} bu kurguyu izleyemedi`);
    } else ({ fix, ...review } = await watchVideo(final, v, scenes, usable, known, seen));
  } catch (e) {
    checkpoint();
    // Üyelik hakkı dolduysa ekip beklenir; üretim aynı kurgudan sürer.
    if (team && e instanceof TemporaryError) throw e;
    notes.push(`Üretim: Son izleme yapılamadı, videoyu dikkatle izleyin (${(e as Error).message.slice(0, 160)})`);
  }
  // Baştan yapılamaz denen istekler de onay ekranında nedeniyle durur.
  if (review && v.limits.length) review.requirements.push(...v.limits.map((l) => ({ requirement: l.requirement, ok: false, note: l.why, state: "olamaz" as const })));
  // Süre ölçümle bilinir; izleyen yazmasa da düzeltilir.
  const length = q.errors.filter((e) => e.startsWith("Süre"));
  if (length.length && !fixed) {
    const how = `Seslendirme metnini buna göre ${q.duration > (v.target_seconds ?? ch.max_seconds) ? "kısalt" : "uzat"}.`;
    if (team) wishes.push({ by: "olcum", to: "metin", scene: 0, issue: length[0], fix: how, serious: true });
    else fix = [fix, `${length[0]}. ${how}`].filter(Boolean).join("\n");
  }
  if (team) for (const e of q.errors) {
    const scene = Number(e.match(/^Sahne (\d+) sesi/)?.[1]);
    if (scene) wishes.push({ by: "olcum", to: "ses", scene, issue: e, fix: "Cümleyi daha anlaşılır okut: okunuşu yanlış çıkan kelimeyi düzelt, gerekirse yavaşlat.", serious: true });
  }
  notes.push(...q.warnings.map((w) => `Üretim: ${w}`), ...q.errors.map((w) => `Üretim: SORUN: ${w}`), ...(review?.defects ?? []).map((d) => `Üretim: Son izleme: ${d}`));
  let made: Made = {
    fields: { script, title: v.title, description: v.description, hashtags: v.hashtags, x_text: v.x_text, notes, review, duration: q.duration }, errors: q.errors, fix, ...(team ? { team: { no: draftNo(team), score, wishes } } : {}),
    credits: { credits: [...new Set(scenes.flatMap((s) => [s.credit, ...(s.clips ?? []).map((c) => c.credit)]).filter((c) => c !== null))], aiImages: scenes.some((s) => s.drawn || (s.visual === "gorsel" && Boolean(s.asset))) },
  };
  const first = path.join(dir, "ilk-hal.json"), files = [final, thumb].map((f) => [f, path.join(dir, `ilk-${path.basename(f)}`)] as const);
  let drafts: Draft[] = team ? [...team.drafts, { no: made.team!.no, kind: "kurgu", score, missing: faults(made), notes: wishes }] : [];
  // Düzeltme bir sahneyi iyileştirirken başkasını bozabilir; en az kusurlu hâl saklanır ve sonraki tur ondan başlar.
  let worse = "";
  if (v.repaired && fs.existsSync(first)) {
    const best = JSON.parse(fs.readFileSync(first, "utf8")) as Made;
    if (team ? beats(best, made) : faults(best) < faults(made)) {
      worse = problems(made) || "- İzleyici önceki hâli daha çok beğendi";
      for (const [f, copy] of files) fs.copyFileSync(copy, f);
      made = best;
      // O hâlden çıkan düzeltmeler geri alındı.
      drafts = mark(drafts, best.team?.no ?? -1, best.team?.wishes ?? [], () => false);
    }
  }
  checkpoint();
  // Kullanıcının notu tur sınırına takılmaz; gerekirse bunun için fazladan taslak yapılır.
  const asked = team ? waitingNotes(video(id)!) : [];
  drafts = drafts.map((d) => (asked.length && d.no === made.team?.no ? { ...d, notes: [...d.notes, ...asked] } : d));
  // Zorunlu turda her yorum işlenir; sonrakiler yalnız kusurları giderir ki iyi olan bozulmasın.
  const room = v.repaired < TEAM_ROUNDS && (v.repaired < must || faults(made) > 0);
  const todo = [...asked, ...(!room ? [] : v.repaired < must ? made.team?.wishes ?? [] : (made.team?.wishes ?? []).filter((n) => n.serious))];
  const again = team ? todo.length > 0 : Boolean(made.fix && v.repaired < MAX_REPAIRS && faults(made));
  if (again) {
    for (const [f, copy] of files) fs.copyFileSync(f, copy);
    // Kullanıcının istediği değişiklik, eksik sayısı artsa da geri alınmaz.
    if (asked.length) fs.rmSync(first, { force: true }); else fs.writeFileSync(first, JSON.stringify(made));
    const { script: from, title, description, hashtags, x_text } = made.fields, warn = worse ? `\n\nBir önceki deneme videoyu daha kötü yaptı, aynı yolu deneme. O denemede çıkan sorunlar:\n${worse}` : "";
    updateVideo(id, { script: from, title, description, hashtags, x_text, repaired: v.repaired + 1, ...(team ? { team: { ...team, drafts, from: made.team!.no, todo: todo.map((n, k) => (todo.findIndex((x) => x.to === n.to) === k ? { ...n, fix: n.fix + warn } : n)) } } : { revision: made.fix + warn }) });
    log("bilgi", team ? `${draftNo(team)}. taslak izlendi${worse ? `, ${made.team!.no}. taslak daha iyi olduğundan ondan sürülüyor` : ""}; ${todo.length} yorum işleniyor` : `Son izlemede eksik bulundu, düzeltiliyor (${v.repaired + 1}. tur, en çok ${MAX_REPAIRS}): ${made.fix.slice(0, 160)}`, id);
    return produce(id);
  }
  if (worse) {
    made.fields.notes.push("Üretim: Son düzeltme daha iyi olmadı, videonun en iyi hâli korundu");
    log("bilgi", "Düzeltme daha iyi olmadı, en iyi hâl korundu", id);
  }
  if (v.repaired && faults(made)) made.fields.notes.push(`Üretim: ${v.repaired} düzeltme turundan sonra hâlâ eksik var, nedenleri İstek kontrolü bölümünde`);
  for (const f of [first, ...files.map(([, copy]) => copy)]) fs.rmSync(f, { force: true });
  fs.writeFileSync(path.join(dir, "kunye.json"), JSON.stringify(made.credits));
  updateVideo(id, { ...made.fields, ...(team ? { team: { ...team, drafts, todo: [], changing: false, best: made.team?.no ?? null } } : {}), status: "onay_bekliyor", step: null, file: path.basename(final), thumb: path.basename(thumb), error: null });
  log("bilgi", `Video hazır (${made.fields.duration.toFixed(0)} sn)`, id);

  const { title } = made.fields;
  if (!channel(ch.id).auto_publish) { await notify("Video onayını bekliyor", title); return; }
  // Otomatik paylaşım açıkken bile sorunlu video insan onayına kalır.
  if (made.errors.length || !made.fields.review || faults(made) || made.fields.notes.some((n) => /^(DOĞRULUK|Hazır metin)/.test(n))) {
    log("uyari", "Kalite kontrolde sorun bulundu, otomatik paylaşılmadı; onayınızı bekliyor", id);
    await notify("Video kontrolden geçemedi, onayını bekliyor", title);
  } else if (!channel(ch.id).platforms.length) {
    log("uyari", "Kanalda paylaşılacak yer seçili değil, video onayınızı bekliyor", id);
    await notify("Video onayını bekliyor", title);
  } else approve(id);
}

/** Kullanıcının değişiklik isteği süreyi veya hazır metni de değiştirebilir; otomatik düzeltme değiştiremez. */
async function readChange(v: Video): Promise<void> {
  if (v.repaired) return;
  const known = v.limits, r = await readOne(profile(v), v.revision!, JSON.stringify(v.script!.scenes.map((s) => ({ seslendirme: s.narration, ekran: s.headline }))));
  updateVideo(v.id, { given: r.text_change === "yok" ? v.given : r.text_change === "tamami" ? r.given : [], ...(r.min_seconds ? { min_seconds: r.min_seconds, max_seconds: r.max_seconds, target_seconds: r.target_seconds } : {}), ...(r.palette ? { palette: r.palette } : {}), limits: [...known, ...r.limits.filter((l) => !known.some((k) => k.requirement === l.requirement))] });
}
const texts = (script: Script, notes: string[]): Partial<Video> => ({
  notes, title: script.title, description: script.description, hashtags: script.hashtags.map((h) => h.replace(/[#\s]/g, "")).filter(Boolean), x_text: script.x_text,
});
async function writeFirst(ch: Profile, v: Video, plan: string, help: Help | null = null): Promise<void> {
  // Codex hakkı dolmaya yakınsa senarist baştan başka görsel seçsin; yoksa o sahneler yazıya dönerdi.
  let spared = "";
  if (!v.script && ch.image_service === CODEX && usableStyles(ch).includes("gorsel")) {
    const why = await codexBusy();
    if (why) { ch = { ...ch, styles: ch.styles.filter((s) => s !== "gorsel") }; spared = `Yapay zeka görseli kullanılmadı (${why})`; }
  }
  const { script, notes } = await writeScript(ch, v, plan, help);
  if (spared) { notes.push(spared); log("uyari", spared, v.id); }
  // Ekip sonradan kapatılsa da değişmeyen sahnelerin sesi ve geçişi aynı kalır.
  updateVideo(v.id, { ...texts(script, notes), script: v.script ? carry(v.script, script) : script, revision: null, ...(v.tags.length ? {} : { tags: cleanTags(script.tags ?? []) }) });
  log("bilgi", `Senaryo hazır: ${script.title}`, v.id);
}

interface Made { fields: Pick<Video, "title" | "description" | "hashtags" | "x_text" | "notes" | "review"> & { script: Script; duration: number }; errors: string[]; /** Senariste verilecek düzeltme; boşsa düzeltilecek bir şey yok. */ fix: string; /** Ekibin bu kurguya dediği */ team?: { no: number; score: number | null; wishes: TeamNote[] }; credits: { credits: string[]; aiImages: boolean } }
/** Anlaşılamayan ve baştan yapılamaz denen şartlar kusur sayılmaz; onay ekranında ayrı görünür. */
const unmet = (r: Review | null) => r?.requirements.filter((x) => !x.ok && !x.state) ?? [];
const faults = (m: Made) => (m.fields.review?.defects.length ?? 0) + unmet(m.fields.review).length + m.errors.length;
/** İzlenemeyen kurgu kusursuz sayılmaz; kusur eşitse izleyicinin daha çok beğendiği kalır. */
const beats = (a: Made, b: Made) => (!a.fields.review !== !b.fields.review ? !b.fields.review : faults(a) !== faults(b) ? faults(a) < faults(b) : (a.team?.score ?? 0) > (b.team?.score ?? 0));
const problems = (m: Made) => [...unmet(m.fields.review).map((x) => `${x.requirement}: ${x.note}`), ...(m.fields.review?.defects ?? []), ...m.errors].map((x) => `- ${x}`).join("\n");

const crewBrief = (v: Video, team: Team) => ({ fotograf: `${team.plan?.tasks.fotograf ?? ""}${remembers(v.channel_id, "fotograf")}`, video: `${team.plan?.tasks.video ?? ""}${remembers(v.channel_id, "video")}` });
/** Ses modeli işlemciyi doldurur; kurgu ve başka videonun sesi bitene kadar sırasını bekler. */
const readAloud = <T extends { voices: Spoken[] }>(script: Pick<Script, "scenes">, job: () => Promise<T>): Promise<T> =>
  work<T>({ agent: "ses", wait: true, task: `${script.scenes.length} sahneyi seslendiriyor`, tell: (r) => r.voices.map((x, i) => `${i + 1}. ${x.duration.toFixed(1)} sn, duyulan: ${x.heard}`).join("\n") }, (w) => HEAVY.run(() => { w.start(); return job(); }, w.signal));
const timed = (script: Script, plan: Plan, voices: Pick<Spoken, "file" | "duration" | "words">[]): TimedScene[] =>
  script.scenes.map((s, i) => ({ ...s, ...plan.slots[i], audio: voices[i].file, duration: voices[i].duration, words: voices[i].words, asset: null, asset_kind: null, asset_seconds: null, credit: null }));
/** Görselleri ses bitmeden, metinden hesaplanan sürelerle hazırlar. Yalnız dosyalar kalır; yerleştirmeyi sesle birlikte asıl adım yapar. */
async function sketch(ch: Profile, v: Video, script: Script, dir: string, round: Round): Promise<void> {
  // Biraz uzun hesaplanır ki kesilen çekim gerçek süreye yetsin.
  const voices = script.scenes.map((s) => ({ file: "", words: [], duration: (1.1 * spokenLength({ scenes: [s] })) / WORDS_PER_SECOND }));
  await addVisuals(ch, dir, timed(script, schedule(voices.map((x) => x.duration), timesOf(v)), voices), script, [], ch.team ? crewBrief(v, teamOf(v)) : null, round);
}
/** Metin yazarı yorumları işlerken, yorum almayan sahnelerin sesi okunur ve görüntüsü aranır. Aksarsa sırası gelince yapılır. */
async function ahead(ch: Profile, v: Video, script: Script, dir: string, at: number[]): Promise<void> {
  if (!at.length) return;
  const quiet = (e: unknown) => { if (e instanceof Halt) throw e; checkpoint(); };
  const some = { scenes: at.map((i) => script.scenes[i]) };
  await together([
    // Ücretli ses servisi yalnız kesinleşen metni okur.
    ch.voice_provider === "yerel" ? readAloud(some, async () => ({ voices: await speakLines(ch, { ...script, ...some }, dir) })).catch(quiet) : null,
    sketch(ch, v, script, dir, { only: new Set(at), failed: new Map() }).catch(quiet),
  ]);
}

/** İstekte sahnelerin saniyeleri verildiyse görüntü o anda değişir. */
export function timesOf(v: Pick<Video, "given" | "target_seconds">): { starts: number[] | null; total: number | null } {
  const at = v.given.map((g) => g.start), end = v.given.at(-1)?.end ?? null;
  const ok = at.length > 1 && at.every((x, i) => typeof x === "number" && (i ? x > (at[i - 1] ?? Infinity) : x < 0.5));
  const total = v.target_seconds ?? (ok ? end : null);
  return { total, starts: ok && total && (at.at(-1) as number) < total - 0.5 ? (at as number[]) : null };
}

/** Dosya adı metne ve okunuşa göredir; erken okunan cümle asıl adımda yeniden okunmaz. */
function speakLines(ch: Profile, script: Script, dir: string, pace = 1): Promise<Spoken[]> {
  const voice = script.voice ?? ch.voice_name, special = ({ narration, say: x }: Script["scenes"][number]) => (x && (x.text !== narration || x.speed !== 1 || x.respell.length || x.take) ? [JSON.stringify(x)] : []);
  return speak(ch, script.scenes.map((s) => ({
    text: s.narration, say: s.say, base: path.join(dir, `ses-${hash("kirpik", ch.voice_provider, voice, s.narration, ...special(s), ...(pace > 1 ? [pace] : []))}`),
  })), pace, voice);
}
/** Seslendirmeyi üretir ve sahneleri zamana yerleştirir. Metin istenen süreye sığmıyorsa ses anlaşılır kaldığı kadar hızlanır. */
async function timedVoices(ch: Profile, v: Video, script: Script, dir: string, fixed: boolean) {
  const say = (pace: number) => speakLines(ch, script, dir, pace);
  const lengths = (l: Spoken[]) => l.map((x) => x.duration), times = timesOf(v);
  let voices = await say(1), plan = schedule(lengths(voices), times);
  const most = ch.max_seconds * FPS;
  const need = times.total ? paceFor(lengths(voices), times) : fixed && plan.total > most ? Math.min(MAX_PACE, plan.total / most) : 1;
  // ElevenLabs'te hız değişmez ve her çağrı ücretlidir.
  if (need > 1 && ch.voice_provider === "yerel" && script.scenes.every((s) => s.say)) {
    // Ekipte üç okumadan seçilen ton korunur: ses baştan okunmaz, tınısı bozulmadan kısaltılır. Çok hızlanacaksa önce hızlı okutulur.
    if (need > MAX_STRETCH) voices = await say(Math.min(MAX_PACE, Math.ceil(need * 100) / 100));
    const read = voices, left = () => (times.total ? paceFor(lengths(read), times) : Math.max(1, schedule(lengths(read), times).total / most));
    for (let k = left() * 1.005, n = 0; k > 1.005 && n < 4; n++, k *= 1.02) {
      voices = await Promise.all(read.map((x) => squeeze(x, Math.min(MAX_STRETCH, k))));
      plan = schedule(lengths(voices), times);
      if (k >= MAX_STRETCH || !(times.total ? plan.over : plan.total > most)) break;
    }
    plan = schedule(lengths(voices), times);
  } else if (need > 1 && ch.voice_provider === "yerel") {
    for (let pace = Math.ceil(need * 102) / 100, k = 0; k < 3; k++, pace = Math.ceil(pace * 104) / 100) {
      pace = Math.min(MAX_PACE, pace);
      voices = await say(pace);
      plan = schedule(lengths(voices), times);
      if (pace >= MAX_PACE || !(times.total ? plan.over : plan.total > most)) break;
    }
  }
  return { voices, plan };
}

const MADE_SOUNDS = ["muzik.wav", "efekt.wav"];
/** Klasörde müzik varsa o çalar; yoksa videonun sahnelerine göre özgün müzik üretilir. Efektler her durumda üretilir. */
async function makeSound(id: number, ch: Profile, script: Script, scenes: TimedScene[], dir: string): Promise<Sound> {
  const wanted = ch.music_volume > 0 && script.music !== "yok", own = wanted ? pickMusic(id) : null, k = ch.music_volume / 0.12;
  const [music, effects] = MADE_SOUNDS.map((f) => path.join(dir, f));
  const make = { music: wanted && !own ? music : null, effects: script.effects === false ? null : effects };
  if (make.music || make.effects) await run(path.join(ROOT, ".venv/bin/python"), [path.join(ROOT, "python/muzik.py")], {
    input: JSON.stringify({
      ...make, total: Math.max(...scenes.map((s) => s.from + s.frames)) / FPS, mood: script.music && script.music !== "yok" ? script.music : "merak", seed: id,
      cuts: scenes.slice(1).map((s) => s.from / FPS), hits: scenes.slice(1).filter((s) => s.visual === "buyuk_sayi" || s.visual === "cubuk_grafik").map((s) => s.from / FPS + 0.25),
    }), timeoutMs: 120_000,
  });
  return { music: own ?? make.music, gain: own ? 0.3 * k : 0.55 * k, effects: make.effects };
}

const ENTER = { yukari: "aşağıdan yükselir", perde: "perde gibi yandan açılır", itme: "yandan iterek girer", yakinlas: "büyükten küçülerek oturur", solma: "yumuşakça belirir" };
/** Son izlemeye kesin bilgi olarak verilen, dosyadan ve kurgudan ölçülen değerler. */
function facts(ch: Profile, v: Video, script: Script, scenes: TimedScene[], voices: Spoken[], sound: Sound, q: Quality): string[] {
  const clips = scenes.flatMap((s) => s.clips ?? []), p = v.palette, sec = (n: number) => (n / FPS).toFixed(1).replace(".", ",");
  const colors = p && [["zemin", p.background], ["vurgu", p.accent], ["sayılar", p.number], ["yazılar", p.text]].filter(([, c]) => c).map(([n, c]) => `${n} ${c}`).join(", ");
  const graphs = scenes.some((s) => s.visual === "cubuk_grafik" && chartOf(s) === "sutun"), voice = script.voice ?? ch.voice_name;
  const heard = voices.filter((x) => x.pitch), hz = heard.reduce((n, x) => n + x.pitch!, 0) / (heard.length || 1), cuts = scenes.slice(1).filter((s) => s.cut);
  return [
    `Süre ${q.duration.toFixed(1)} saniye, çözünürlük ${q.size} (dikey), saniyede ${q.fps} kare, H.264`,
    `Görüntünün değiştiği saniyeler: ${[...new Set(scenes.flatMap((s) => [s.from, ...(s.clips ?? []).map((c) => s.from + c.from)]))].sort((a, b) => a - b).map(sec).join("; ")}`,
    `Sahnelerin başladığı saniyeler: ${scenes.map((s) => sec(s.from)).join("; ")}. Seslendirmelerin başladığı saniyeler: ${scenes.map((s) => sec(s.voice)).join("; ")}`,
    `Ses: Türkçe seslendirme${ch.voice_provider === "yerel" ? `, ${voice.startsWith("F") ? "kadın" : "erkek"} sesi${ch.team && heard.length ? ` (${VOICES[voice]?.about ?? ""}; ölçülen perde ${hz.toFixed(0)} Hz, erkek sesinde 110 Hz altı tok sayılır)` : ""}` : ""}. Müzik: ${!sound.music ? "yok" : sound.music.endsWith("muzik.wav") ? `var, bu video için üretilmiş özgün müzik (hava: ${script.music ?? "merak"}${script.music === "sakin" ? "" : "; tempo ve davullar sona doğru yükselir"}), telifsiz, konuşma sırasında kısılır` : "var, kanal sahibinin klasöründen, konuşma sırasında kısılır"}`,
    `Ses efektleri: ${sound.effects ? "açılışta vuruş, her sahne geçişinde whoosh, sayı ve grafik sahnelerinde bass vuruşu, son sahneden önce yükselme" : "yok"}`,
    `Hareket: ekrandaki sayılar sıfırdan sayarak çıkar (yıl ve tarih hariç), yazılar animasyonla girer, fotoğraf ve çizimlerde yavaş, kesintisiz kamera hareketi vardır${graphs ? "; grafik üç boyutlu sütunlarla büyüyerek çizilir" : ""}; sahne geçişleri hareketlidir${cuts.length ? `: ${scenes.flatMap((s, i) => (i && s.cut ? [`sahne ${i + 1} ${ENTER[s.cut.enter]}`] : [])).join(", ")}` : ""}`,
    `Arkadaki görüntüler: ${clips.filter((c) => c.kind === "video").length} gerçek video ve ${clips.filter((c) => c.kind === "image" && c.credit).length} gerçek fotoğraf; hepsi telifsiz veya ticari kullanıma açık lisanslı. Yapay zeka çizimi: ${scenes.filter((s) => s.drawn || (s.visual === "gorsel" && s.asset)).length} sahne`,
    ...(colors ? [`İstekten alınan renkler uygulandı: ${colors}${p!.mute ? "; arkadaki görüntülerin kendi renkleri kısıldı" : ""}`] : []),
    `Altyazı: seslendirmeyle eş zamanlı, kelime kelime vurgulu${script.source_line?.trim() ? `. Son sahnede kaynak yazısı: "${script.source_line.trim()}"` : ""}`,
  ];
}
