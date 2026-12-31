import Link from "next/link";
import { notFound } from "next/navigation";
import { channel, channels, library, parts, seriesOf, tagCounts, topic, topicStats, topics } from "@/src/core/db";
import { removeTopic, saveTopic } from "../../actions-topics";
import { ActionForm, Submit } from "../../client";
import { n } from "../../lib";
import { Pager, pageOf } from "../../pager";
import { Dot, PlanState, RequestBox, Tags, Tiles } from "../../parts";
import { TopicFields } from "../../topic-form";

const SERIES = 12, SINGLES = 24;
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sekme?: string; sayfa?: string }> }) {
  const { id } = await params, q = await searchParams;
  const t = /^\d+$/.test(id) ? topic(Number(id)) : null;
  if (!t) notFound();
  const c = channel(t.channel_id), st = topicStats().get(t.id)!, settings = q.sekme === "ayar";
  const all = seriesOf(t.id), { page, last } = pageOf(q.sayfa, all.length, SERIES);
  const single = library({ topic: t.id, single: true }, SINGLES), tags = tagCounts(t.id).slice(0, 14);
  return (<>
    <header className="head">
      <h1><Dot t={t} />{t.name}</h1>
      <p className="soft">{channels().length > 1 ? `${c.name}. ` : ""}{n(st.videos)} video, {n(st.waiting)} onay bekliyor, {n(st.live)} yayında, {n(st.views)} izlenme</p>
      <div className="tabs" role="navigation" aria-label="Konu bölümleri"><Link href={`/konu/${t.id}`} aria-current={settings ? undefined : "page"}>Videolar</Link><Link href={`/konu/${t.id}?sekme=ayar`} aria-current={settings ? "page" : undefined}>Konu ayarları</Link></div>
    </header>
    {settings ? (<>
      <ActionForm key={t.id} action={saveTopic} className="panel form narrow"><input type="hidden" name="id" value={t.id} /><TopicFields t={t} c={c} /><div><Submit className="main">Konuyu kaydet</Submit></div></ActionForm>
      {topics(t.channel_id).length > 1 ? <ActionForm action={removeTopic} style={{ marginTop: 16 }}><input type="hidden" name="id" value={t.id} /><Submit confirm="Eminim, konuyu sil">Konuyu sil</Submit><p className="hint" style={{ marginTop: 8 }}>İçindeki videolar silinmez, kanalın ilk konusuna taşınır.</p></ActionForm> : null}
    </>) : (<>
      <RequestBox topicId={t.id} />
      {t.prompt ? null : <p className="hint">Bu konunun kendi promptu yok, kanalın genel promptu kullanılıyor. <Link href={`/konu/${t.id}?sekme=ayar`}>Prompt yaz</Link></p>}
      {tags.length ? <Tags list={tags.map((x) => x.tag)} topicId={t.id} /> : null}
      {all.length ? <h2>Seriler</h2> : null}
      {all.slice((page - 1) * SERIES, page * SERIES).map((s) => {
        const ps = parts(s.id);
        return (
          <section className="serie" key={s.id}>
            <div className="row"><h3><Link href={`/seri/${s.id}`}>{s.name}</Link></h3><span className="soft small">{ps.length ? `${ps.length} bölüm` : s.plan === "hazir" ? "Bölüm yok" : ""}</span></div>
            <PlanState s={s} />
            {ps.length ? <Tiles list={ps} part><Link className="card more" href={`/seri/${s.id}#devam`}><div className="cover">Devam bölümü</div></Link></Tiles> : null}
          </section>
        );
      })}
      <Pager page={page} last={last} href={(p) => `/konu/${t.id}?sayfa=${p}`} />
      {single.total ? <><h2>Tekil videolar</h2><Tiles list={single.rows} />{single.total > SINGLES ? <p style={{ marginTop: 16 }}><Link href={`/videolar?konu=${t.id}`}>Konunun tüm videolarını gör ({n(st.videos)})</Link></p> : null}</> : null}
      {!all.length && !single.total ? <p className="soft">Bu konuda henüz video yok. Yukarıya ne istediğinizi yazın.</p> : null}
    </>)}
  </>);
}
