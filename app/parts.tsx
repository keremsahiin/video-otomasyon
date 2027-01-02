import Link from "next/link";
import { channel, channels, series, topic, topics, viewsOf } from "@/src/core/db";
import { type Draft, type Limit, STEPS, type Review, type Role, type Series, type Step, type TeamNote, type Topic, type Video, draftNo } from "@/src/core/types";
import { requestVideos } from "./actions-topics";
import { ActionForm, Submit } from "./client";
import { ROLE, STATUS, WHO, STEP, label, n } from "./lib";

export const accentOf = (t: Topic) => t.accent ?? channel(t.channel_id).accent;
export const Dot = ({ t }: { t: Topic }) => <i className="dot" aria-hidden style={{ background: accentOf(t) }} />;
export const Badge = ({ v }: { v: Pick<Video, "status"> }) => <span className={`badge ${v.status}`}>{STATUS[v.status]}</span>;
export const Tags = ({ list, topicId }: { list: string[]; topicId?: number }) =>
  list.length ? <span className="tags">{list.map((t) => <Link key={t} href={`/videolar?${new URLSearchParams({ ...(topicId ? { konu: String(topicId) } : {}), etiket: t })}`}>{t}</Link>)}</span> : null;

export function Crumbs({ items }: { items: { href?: string; text: string }[] }) {
  return <nav className="crumbs" aria-label="Konum">{items.map((x, i) => <span key={i}>{x.href ? <Link href={x.href}>{x.text}</Link> : x.text}</span>)}</nav>;
}
/** Videonun yeri: Konu / Seri, 2. bölüm. */
export function Place({ v }: { v: Video }) {
  const t = topic(v.topic_id), s = v.series_id ? series(v.series_id) : null;
  return t ? <Crumbs items={[{ href: `/konu/${t.id}`, text: t.name }, ...(s ? [{ href: `/seri/${s.id}`, text: s.name }, { text: `Bölüm ${v.part}` }] : [])]} /> : null;
}

export function Progress({ v }: { v: Video }) {
  if (v.status === "durduruldu" || v.status === "plan_bekliyor") return <Badge v={v} />;
  if (v.status !== "uretiliyor") return <span className="soft">{v.error ? "Bekliyor" : "Sırada"}</span>;
  const team = channel(v.channel_id).team, steps: readonly Step[] = team ? STEPS : STEPS.filter((s) => s !== "toplanti" && s !== "inceleme"), at = v.step ? steps.indexOf(v.step) : -1;
  // Ekip yorumları işledikçe aynı adımlardan yeniden geçilir; kaçıncı taslak olduğu adımın önünde yazar.
  const draft = team && v.team?.drafts.length && v.step ? `${draftNo(v.team)}. taslak: ${v.step === "senaryo" ? "Yorumlar işleniyor" : STEP[v.step]}` : null;
  return (
    <span className="progress"><span>{draft ? draft : !team && v.repaired && v.revision ? `Son izlemede eksik bulundu, düzeltiliyor (${v.repaired}. tur, en çok 3)` : v.step ? STEP[v.step] : "Başlıyor"}</span>
      <span className="steps" role="img" aria-label={`Adım ${Math.max(1, at + 1)} / ${steps.length}`}>{steps.map((s, i) => <i key={s} className={i < at ? "done" : i === at ? "now" : ""} />)}</span></span>
  );
}

export function Tile({ v, part, views }: { v: Video; part?: boolean; views?: number }) {
  return (
    <Link className="card" href={`/videolar/${v.id}`}>
      <div className="cover" style={v.thumb ? { backgroundImage: `url(/api/dosya/${v.id}/kapak?s=${v.duration ?? 0})` } : undefined}>
        {part ? <span className="no">{v.part}</span> : null}
        {v.thumb ? null : <span>{v.status === "uretiliyor" && v.step ? STEP[v.step] : STATUS[v.status]}</span>}
      </div>
      <b>{label(v)}</b>
      <span className="row tight"><Badge v={v} />{views ? <span className="small soft">{n(views)} izlenme</span> : null}</span>
    </Link>
  );
}
export function Tiles({ list, part, children }: { list: Video[]; part?: boolean; children?: React.ReactNode }) {
  const views = viewsOf(list.map((v) => v.id));
  return <div className={part ? "strip" : "grid"}>{list.map((v) => <Tile key={v.id} v={v} part={part} views={views.get(v.id)} />)}{children}</div>;
}
/** Uzun metin sayfayı doldurmasın diye başı görünür, tıklayınca tamamı açılır. */
export const Long = ({ text }: { text: string }) => text.length <= 320 ? <>{text}</> : (
  <details className="long"><summary><span className="short">{text.slice(0, 220).trimEnd()}… </span><span className="more" /></summary><span className="full">{text}</span></details>
);
/** Karşılanmayan, yapılamayan ve anlaşılamayan şartlar nedeniyle birlikte hep açık durur; karşılananlar çoksa onay düğmesini aşağı itmesin diye tek satırda toplanır. */
export function Checks({ list }: { list: Review["requirements"] }) {
  const state = (r: Review["requirements"][number]) => (r.ok ? ["yes", "Karşılandı"] : r.state === "olamaz" ? ["cannot", "Yapılamaz"] : r.state === "belirsiz" ? ["unsure", "Emin olunamadı"] : ["no", "Karşılanmadı"]);
  const row = (r: Review["requirements"][number], i: number) => <li key={i} className={state(r)[0]}>{r.ok ? <span className="sr">Karşılandı: </span> : <b className="state">{state(r)[1]}: </b>}<Long text={r.requirement} />{r.note ? <small>{r.note}</small> : null}</li>;
  const met = list.filter((r) => r.ok), rank = (r: Review["requirements"][number]) => (!r.state ? 0 : r.state === "olamaz" ? 1 : 2), missing = list.filter((r) => !r.ok).sort((a, b) => rank(a) - rank(b));
  return (
    <section className="checks" aria-label="İstek denetimi"><h3>İstediğiniz şartlar</h3>
      {list.length <= 8 ? <ul>{list.map(row)}</ul> : (<>
        {missing.length ? <ul>{missing.map(row)}</ul> : null}
        {met.length ? <details className="met"><summary>{met.length} şart karşılandı</summary><ul>{met.map(row)}</ul></details> : null}</>)}
    </section>
  );
}
const kindOf = (d: Draft) => (d.kind === "istek" ? "İstediğiniz değişiklik" : `${d.no}. taslak: ${d.kind === "kagit" ? "kağıt üstünde" : "kurgulanmış video"}`);
/** Videonun hangi taslaklardan ve yorumlardan geçtiği. */
export function Crew({ v }: { v: Video }) {
  const t = v.team;
  if (!t || (!t.plan && !t.drafts.length)) return null;
  const drafts = t.drafts.filter((d) => d.kind !== "istek").length, notes = t.drafts.reduce((k, d) => k + d.notes.length, 0);
  const row = (x: TeamNote, i: number) => <li key={i}><b>{WHO[x.by]} → {WHO[x.to]}{x.scene ? `, sahne ${x.scene}` : ""}{x.settled === "vazgecti" ? " (itirazla vazgeçildi)" : x.done === undefined ? "" : x.done ? " (yapıldı)" : " (yapılmadı)"}</b><Long text={x.issue} />{x.fix ? <small>{x.fix}</small> : null}{x.talk ? <small>{WHO[x.to]} itiraz etti. {WHO[x.by]}: {x.talk}</small> : null}</li>;
  return (
    <details className="crew"><summary>Ekip çalışması{drafts ? ` (${drafts} taslak, ${notes} yorum)` : ""}</summary>
      {t.plan ? <><h3>Toplantı</h3><p>{t.plan.summary}</p>
        <details><summary>Görev dağılımı</summary><ul>{(Object.keys(t.plan.tasks) as Role[]).map((r) => <li key={r}><b>{WHO[r]}, {ROLE[r].toLocaleLowerCase("tr")}</b>{t.plan!.tasks[r]}</li>)}</ul></details></> : null}
      {t.drafts.map((d, i) => (
        <details key={i} className="draft"><summary><b>{kindOf(d)}</b>{d.kind === "kurgu" && d.no === t.best ? <span className="chosen">Size gelen hâli</span> : null}
          <span className="soft small">{[d.score ? `İzleyici puanı ${d.score}/10` : "", d.kind === "kurgu" ? (d.missing ? `${d.missing} eksik` : "eksik yok") : "", d.notes.length ? `${d.notes.length} yorum` : "yorum yok"].filter(Boolean).join(", ")}</span></summary>
          {d.notes.length ? <ul>{d.notes.map(row)}</ul> : null}
        </details>))}
    </details>
  );
}
/** Yapılamayacak istekler video bitmeden söylenir. */
export function Limits({ list }: { list: Limit[] }) {
  const all = [...new Map(list.map((l) => [l.requirement, l])).values()];
  return all.length ? <section className="checks" aria-label="Yapılamayacak istekler"><h3>Yapılamayacak istekler</h3><ul>{all.map((l) => <li key={l.requirement} className="cannot"><Long text={l.requirement} /><small>{l.why}</small></li>)}</ul></section> : null;
}
export const PlanState = ({ s }: { s: Series }) =>
  s.plan === "hazir" ? null : <p className={s.plan === "hata" ? "bad" : "soft"} style={{ margin: 0 }}>{s.plan === "hata" ? `İstek planlanamadı: ${s.error}` : s.error ? `Yeniden denenecek: ${s.error}` : "İstek okunuyor, bölümlerine ayrılıyor…"}</p>;

/** Konu verilmezse hangi konuya üretileceği sorulur. */
export function RequestBox({ topicId }: { topicId?: number }) {
  const all = channels(), list = topics();
  return (
    <ActionForm action={requestVideos} className="request panel" reset>
      <label htmlFor="istek">Ne üretelim?</label>
      <textarea id="istek" name="request" placeholder="Örnek: Osmanlı'nın üç büyük kuşatması, her biri ayrı video olsun. Gerçek görseller kullan, sonunda haritada göster." />
      <div className="row">
        {topicId ? <input type="hidden" name="topic_id" value={topicId} /> : (
          <select name="topic_id" aria-label="Konu" defaultValue={list[0]?.id}>
            {all.length > 1 ? all.map((c) => <optgroup key={c.id} label={c.name}>{list.filter((t) => t.channel_id === c.id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>) : list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
        <Submit className="main">Üret</Submit>
        <span className="soft small grow">Birden çok video isterseniz bölümlere ayrılır. Boş bırakırsanız konuyu sistem seçer.</span>
      </div>
    </ActionForm>
  );
}
