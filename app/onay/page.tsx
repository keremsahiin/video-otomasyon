import Link from "next/link";
import { topic, videos } from "@/src/core/db";
import { label } from "../lib";
import { Dot } from "../parts";
import { Review } from "../review";

export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const want = Number((await searchParams).v) || 0;
  const list = videos("onay_bekliyor", 1000).reverse(), groups = [...Map.groupBy(list, (v) => v.topic_id)];
  const order = groups.flatMap(([, l]) => l);
  // Karar verilen video listeden çıkınca sıradaki açılır.
  const at = order.find((v) => v.id === want) ?? list.find((v) => v.id > want) ?? order[0];
  return (<><h1>Onay</h1>{at ? (
    <div className="desk">
      <nav className="queue" aria-label="Onay bekleyenler">{groups.map(([tid, l]) => { const t = topic(tid)!; return (
        <section key={tid}><h2><Dot t={t} />{t.name}</h2>{l.map((v) => (
          <Link key={v.id} href={`/onay?v=${v.id}`} aria-current={v.id === at.id ? "true" : undefined} scroll={false}>
            <span className="mini" style={v.thumb ? { backgroundImage: `url(/api/dosya/${v.id}/kapak?s=${v.duration ?? 0})` } : undefined} />
            <span><b>{label(v)}</b><small>{v.duration ? `${Math.round(v.duration)} sn` : ""}{v.review?.requirements.some((r) => !r.ok && !r.state) || v.notes.some((x) => /^DOĞRULUK|SORUN:/.test(x)) ? <span className="bad"> Kontrol edin</span> : null}</small></span>
          </Link>))}</section>); })}</nav>
      <Review key={at.id} v={at} />
    </div>
  ) : <p className="soft">Onay bekleyen video yok. Yeni videolar hazır oldukça burada sıralanır.</p>}</>);
}
