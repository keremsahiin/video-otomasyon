import Link from "next/link";
import { channel, channels, series, topic, topics, viewsOf } from "@/src/core/db";
import { STEPS, type Review, type Series, type Topic, type Video } from "@/src/core/types";
import { requestVideos } from "./actions-topics";
import { ActionForm, Submit } from "./client";
import { STATUS, STEP, label, n } from "./lib";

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
  if (v.status !== "uretiliyor") return <span className="soft">{v.error ? "Bekliyor" : "Sırada"}</span>;
  const at = v.step ? STEPS.indexOf(v.step) : -1;
  return (
    <span className="progress"><span>{v.repaired && v.revision ? "Son izlemede eksik bulundu, düzeltiliyor" : v.step ? STEP[v.step] : "Başlıyor"}</span>
      <span className="steps" role="img" aria-label={`Adım ${Math.max(1, at + 1)} / ${STEPS.length}`}>{STEPS.map((s, i) => <i key={s} className={i < at ? "done" : i === at ? "now" : ""} />)}</span></span>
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
/** Karşılanmayan şartlar hep açık durur; karşılananlar çoksa onay düğmesini aşağı itmesin diye tek satırda toplanır. */
export function Checks({ list }: { list: Review["requirements"] }) {
  const row = (r: Review["requirements"][number], i: number) => <li key={i} className={r.ok ? "yes" : "no"}><span className="sr">{r.ok ? "Karşılandı: " : "Karşılanmadı: "}</span><Long text={r.requirement} />{r.note ? <small>{r.note}</small> : null}</li>;
  const met = list.filter((r) => r.ok), missing = list.filter((r) => !r.ok);
  return (
    <section className="checks" aria-label="İstek denetimi"><h3>İstediğiniz şartlar</h3>
      {list.length <= 8 ? <ul>{list.map(row)}</ul> : (<>
        {missing.length ? <ul>{missing.map(row)}</ul> : null}
        {met.length ? <details className="met"><summary>{met.length} şart karşılandı</summary><ul>{met.map(row)}</ul></details> : null}</>)}
    </section>
  );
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
