import Link from "next/link";
import { db } from "@/src/core/db";
import { PLATFORM, when } from "../lib";
export default function Page() {
  const cs = db().prepare("SELECT c.*, p.platform, p.url, p.video_id, v.title FROM comments c JOIN posts p ON p.id = c.post_id JOIN videos v ON v.id = p.video_id ORDER BY c.created_at DESC LIMIT 300").all() as { id: number; author: string; text: string; created_at: string; platform: keyof typeof PLATFORM; url: string | null; video_id: number; title: string }[];
  return (<><h1>Yorumlar</h1>{cs.length ? <div className="panel">{cs.map((c) => (
    <div className="post" key={c.id}><b>{c.author}</b> <span className="soft small">{PLATFORM[c.platform]}, {when(c.created_at)}</span><div>{c.text}</div>
      <span className="small soft"><Link href={`/videolar/${c.video_id}`}>{c.title}</Link>{c.url ? <>, <a href={c.url} target="_blank" rel="noreferrer noopener">yanıtlamak için gönderiyi aç</a></> : null}</span></div>))}</div>
    : <p className="soft">Henüz yorum yok. Bağlı hesaplardaki yorumlar yaklaşık 3 saatte bir buraya gelir. TikTok yorumları alınmaz.</p>}</>);
}
