import Link from "next/link";
import { notFound } from "next/navigation";
import { parts, series, topic, topics, viewsOf } from "@/src/core/db";
import { dropPart, nextPart, removeSeries, replan, saveSeries } from "../../actions-topics";
import { ActionForm, Submit } from "../../client";
import { label, n } from "../../lib";
import { Limits, Badge, Crumbs, Long, PlanState, Progress, Tags } from "../../parts";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = /^\d+$/.test(id) ? series(Number(id)) : null;
  if (!s) notFound();
  const t = topic(s.topic_id)!, ps = parts(s.id), views = viewsOf(ps.map((v) => v.id));
  const hidden = <input type="hidden" name="id" value={s.id} />;
  return (<>
    <header className="head"><Crumbs items={[{ href: `/konu/${t.id}`, text: t.name }, { text: "Seri" }]} /><h1>{s.name}</h1><PlanState s={s} />
      {s.plan === "hazir" ? null : <ActionForm action={replan} className="row">{hidden}{s.error ? <Submit>Şimdi dene</Submit> : null}</ActionForm>}</header>
    <Limits list={ps.flatMap((v) => v.limits)} />
    {ps.length ? <ol className="parts">{ps.map((v) => (
      <li key={v.id}>
        <Link className="mini" href={`/videolar/${v.id}`} aria-hidden tabIndex={-1} style={v.thumb ? { backgroundImage: `url(/api/dosya/${v.id}/kapak?s=${v.duration ?? 0})` } : undefined} />
        <div className="grow"><span className="soft small">Bölüm {v.part}</span><h3><Link href={`/videolar/${v.id}`}>{label(v)}</Link></h3><span className="row tight"><Badge v={v} />{views.get(v.id) ? <span className="small soft">{n(views.get(v.id)!)} izlenme</span> : null}<Tags list={v.tags} /></span>
          {v.status === "uretiliyor" ? <Progress v={v} /> : v.error ? <p className="small bad" style={{ margin: "4px 0 0" }}>{v.error}</p> : null}</div>
        {["sirada", "hata", "durduruldu", "plan_bekliyor"].includes(v.status) && !v.file ? <ActionForm action={dropPart}><input type="hidden" name="id" value={v.id} /><Submit confirm="Eminim, çıkar">Çıkar</Submit></ActionForm> : null}
      </li>))}</ol> : null}
    {s.plan === "hazir" ? <ActionForm action={nextPart} className="panel form" id="devam" reset>{hidden}
      <label>Devam bölümü<textarea name="wish" placeholder="Bu bölümde ne anlatılsın? Boş bırakırsanız serinin doğal devamını sistem seçer." /></label>
      <div><Submit className="main">Devam bölümü üret</Submit></div></ActionForm> : null}
    <h2>Seri bilgileri</h2>
    <ActionForm key={`${s.name}-${s.topic_id}-${s.requirements.length}`} action={saveSeries} className="panel form">{hidden}
      {s.request ? <div><b>İsteğiniz</b><div className="quote"><Long text={s.request} /></div></div> : null}
      <div className="cols"><label>Seri adı<input name="name" defaultValue={s.name} maxLength={80} /></label>
        <label>Konusu<select name="topic_id" defaultValue={s.topic_id}>{topics(t.channel_id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>
      <label>Bölümlerde aranacak şartlar<textarea name="requirements" defaultValue={s.requirements.join("\n")} placeholder="Her satıra bir şart" style={{ minHeight: 110 }} /></label>
      <p className="hint">Yeni bölümler bu şartlara göre yazılır ve bitince denetlenir. Üretilmiş bölümler değişmez.</p>
      <div><Submit>Seriyi kaydet</Submit></div></ActionForm>
    {ps.length ? null : <ActionForm action={removeSeries} style={{ marginTop: 16 }}>{hidden}<Submit confirm="Eminim, seriyi sil">Seriyi sil</Submit></ActionForm>}
  </>);
}
