import Link from "next/link";
import { videos } from "@/src/core/db";
import { recentRuns, runs } from "@/src/core/crew";
import { LastWords, Lessons } from "../chat";
import { Cards, Hold, Recent } from "../crew";
import { label } from "../lib";
import { Badge, Place, Progress } from "../parts";

export default function Page() {
  const open = videos(["uretiliyor", "plan_bekliyor", "durduruldu"]).reverse(), live = open.filter((v) => v.status === "uretiliyor"), rest = open.filter((v) => v.status !== "uretiliyor");
  return (<><h1>Ekip</h1>
    {live.length ? live.map((v) => (<section key={v.id} className="making" aria-label={`Üretilen video: ${label(v)}`}>
      <div className="row bar" style={{ alignItems: "flex-start" }}><div className="grow"><Place v={v} /><h2 style={{ margin: 0 }}><Link href={`/videolar/${v.id}/ekip`}>{label(v)}</Link></h2></div><div style={{ width: 260 }}><Progress v={v} /></div><Hold v={v} /></div>
      <Cards v={v} list={runs(v.id)} /><LastWords v={v} />
    </section>)) : <p className="soft">Şu an üretilen video yok, ekip boşta. Yeni bir istek verince agent&apos;ların ne yaptığı burada canlı görünür. Sırada iş varsa iki video birlikte üretilir.</p>}
    {rest.length ? <><h2>Sizi bekleyenler</h2><ul className="parts">{rest.map((v) => <li key={v.id}><div className="grow"><Place v={v} /><Link href={`/videolar/${v.id}/ekip`}>{label(v)}</Link></div><Badge v={v} />{v.status === "durduruldu" ? <Hold v={v} /> : <Link className="btn main" href={`/videolar/${v.id}/ekip`}>Planı oku</Link>}</li>)}</ul></> : null}
    <Lessons />
    <h2>Son işler</h2><Recent list={recentRuns(40)} />
  </>);
}
