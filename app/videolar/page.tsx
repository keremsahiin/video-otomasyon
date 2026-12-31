import Link from "next/link";
import { channels, db, videos } from "@/src/core/db";
import { STATUS, label, n } from "../lib";
import { Pager, pageOf } from "../pager";
const SIZE = 60;
export default async function Page({ searchParams }: { searchParams: Promise<{ sayfa?: string }> }) {
  const { page, last } = pageOf((await searchParams).sayfa, (db().prepare("SELECT count(*) n FROM videos").get() as { n: number }).n, SIZE);
  const views = new Map((db().prepare("SELECT video_id id, sum(views) n FROM posts GROUP BY video_id").all() as { id: number; n: number }[]).map((r) => [r.id, r.n]));
  const list = videos(undefined, SIZE, (page - 1) * SIZE);
  const names = new Map(channels().map((c) => [c.id, c.name]));
  return (<><h1>Videolar</h1>{list.length ? <div className="grid">{list.map((v) => (
    <Link className="card" href={`/videolar/${v.id}`} key={v.id}>
      <div className="cover" style={v.thumb ? { backgroundImage: `url(/api/dosya/${v.id}/kapak)` } : undefined}>{v.thumb ? null : STATUS[v.status]}</div>
      <b>{label(v)}</b><span className="small soft">{names.size > 1 ? `${names.get(v.channel_id)}, ` : ""}{STATUS[v.status]}{views.get(v.id) ? `, ${n(views.get(v.id)!)} izlenme` : ""}</span>
    </Link>))}<div style={{ gridColumn: "1 / -1" }}><Pager page={page} last={last} href={(p) => `/videolar?sayfa=${p}`} /></div></div> : <p className="soft">Henüz video yok. Ana sayfadan ilk videoyu üretebilirsiniz.</p>}</>);
}
