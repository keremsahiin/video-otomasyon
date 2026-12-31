import { notFound } from "next/navigation";
import { db, posts, video } from "@/src/core/db";
import { PLATFORM, STATUS, STEP, when } from "../../lib";
import { PlanControls, PostRow } from "../../posts";
import { Review } from "../../review";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = /^\d+$/.test(id) ? video(Number(id)) : null;
  if (!v) notFound();
  const ps = posts(v.id);
  const cs = db().prepare("SELECT c.*, p.platform FROM comments c JOIN posts p ON p.id = c.post_id WHERE p.video_id = ? ORDER BY c.created_at DESC").all(v.id) as { id: number; author: string; text: string; platform: keyof typeof PLATFORM; created_at: string }[];
  return (<>
    <p className="soft">{STATUS[v.status]}{v.step && v.status === "uretiliyor" ? `: ${STEP[v.step]}` : ""}{v.scheduled_at && v.status === "onaylandi" ? `, ${when(v.scheduled_at)}` : ""}</p>
    <Review v={v} />
    {ps.length ? <><h2>Paylaşımlar</h2><div className="panel"><PlanControls v={v} posts={ps} />{ps.map((p) => <PostRow key={p.id} p={p} v={v} />)}</div></> : null}
    {cs.length ? <><h2>Yorumlar</h2><div className="panel">{cs.map((c) => <div className="post" key={c.id}><b>{c.author}</b> <span className="soft small">{PLATFORM[c.platform]}, {when(c.created_at)}</span><div>{c.text}</div></div>)}</div></> : null}
  </>);
}
