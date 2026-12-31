import Link from "next/link";
import { notFound } from "next/navigation";
import { db, parts, posts, video } from "@/src/core/db";
import { nextPart } from "../../actions-topics";
import { ActionForm, Submit } from "../../client";
import { PLATFORM, when } from "../../lib";
import { Badge, Progress, Tags } from "../../parts";
import { PlanControls, PostRow } from "../../posts";
import { Review } from "../../review";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = /^\d+$/.test(id) ? video(Number(id)) : null;
  if (!v) notFound();
  const ps = posts(v.id), mates = v.series_id ? parts(v.series_id) : [], at = mates.findIndex((x) => x.id === v.id);
  const cs = db().prepare("SELECT c.*, p.platform FROM comments c JOIN posts p ON p.id = c.post_id WHERE p.video_id = ? ORDER BY c.created_at DESC").all(v.id) as { id: number; author: string; text: string; platform: keyof typeof PLATFORM; created_at: string }[];
  return (<>
    <div className="row bar">
      <Badge v={v} />{v.status === "uretiliyor" ? <Progress v={v} /> : null}{v.scheduled_at && v.status === "onaylandi" ? <span className="soft">{when(v.scheduled_at)}</span> : null}
      <Tags list={v.tags} />
      <span className="grow" />
      {mates[at - 1] ? <Link className="btn" href={`/videolar/${mates[at - 1].id}`}>Önceki bölüm</Link> : null}
      {at >= 0 && mates[at + 1] ? <Link className="btn" href={`/videolar/${mates[at + 1].id}`}>Sonraki bölüm</Link> : null}
    </div>
    <Review key={v.id} v={v} />
    {v.script ? <><h2>Devamı</h2><ActionForm action={nextPart} className="panel form"><input type="hidden" name="video_id" value={v.id} />
      <label>Devam bölümünde ne olsun?<textarea name="wish" maxLength={500} placeholder="Boş bırakırsanız doğal devamını sistem seçer" /></label>
      <div><Submit>Devam bölümü üret</Submit></div></ActionForm></> : null}
    {ps.length ? <><h2>Paylaşımlar</h2><div className="panel"><PlanControls v={v} posts={ps} />{ps.map((p) => <PostRow key={p.id} p={p} v={v} />)}</div></> : null}
    {cs.length ? <><h2>Yorumlar</h2><div className="panel">{cs.map((c) => <div className="post" key={c.id}><b>{c.author}</b> <span className="soft small">{PLATFORM[c.platform]}, {when(c.created_at)}</span><div>{c.text}</div></div>)}</div></> : null}
  </>);
}
