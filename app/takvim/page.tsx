import Link from "next/link";
import { db, video } from "@/src/core/db";
import type { Post } from "@/src/core/types";
import { label } from "../lib";
import { PlanControls, PostRow } from "../posts";
export default function Page() {
  const open = db().prepare("SELECT * FROM posts WHERE status <> 'yayinda' ORDER BY scheduled_at, id").all() as unknown as Post[];
  const byVideo = Map.groupBy(open, (p) => p.video_id);
  const days = Map.groupBy([...byVideo.entries()], ([, ps]) => new Date(ps[0].scheduled_at).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" }));
  return (<><h1>Takvim</h1>{days.size ? [...days].map(([day, list]) => (
    <section key={day}><h2>{day}</h2><div className="stack">{list.map(([id, ps]) => { const v = video(id)!; return (
      <div className="panel" key={id}><h3><Link href={`/videolar/${id}`}>{label(v)}</Link></h3><PlanControls v={v} posts={ps} />{ps.map((p) => <PostRow key={p.id} p={p} v={v} />)}</div>); })}</div></section>
  )) : <p className="soft">Planlanmış paylaşım yok. Onayladığınız videolar burada gün gün sıralanır.</p>}</>);
}
