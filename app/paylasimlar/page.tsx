import Link from "next/link";
import { channels, db } from "@/src/core/db";
import { PLATFORMS, type Platform, type Post } from "@/src/core/types";
import { PLATFORM, n, when } from "../lib";
import { Pager, pageOf } from "../pager";

const SIZE = 100;

type Row = Post & { title: string; channel_id: number };
export default async function Page({ searchParams }: { searchParams: Promise<{ yer?: string; kanal?: string; sayfa?: string }> }) {
  const q = await searchParams;
  const place = PLATFORMS.find((p) => p === q.yer);
  const chs = channels();
  const ch = chs.find((c) => String(c.id) === q.kanal);
  const all = (db().prepare("SELECT p.*, v.title, v.channel_id FROM posts p JOIN videos v ON v.id = p.video_id WHERE p.status = 'yayinda' ORDER BY p.published_at DESC").all() as unknown as Row[]).filter((r) => !ch || r.channel_id === ch.id);
  const rows = all.filter((r) => !place || r.platform === place);
  const { page, last } = pageOf(q.sayfa, rows.length, SIZE);
  const sum = (list: Row[], k: "views" | "likes" | "comments" | "shares") => list.reduce((a, r) => a + r[k], 0);
  const href = (yer?: Platform, kanal?: number) => { const s = new URLSearchParams({ ...(yer ? { yer } : {}), ...(kanal ? { kanal: String(kanal) } : {}) }).toString(); return `/paylasimlar${s ? `?${s}` : ""}`; };
  return (<>
    <h1>Paylaşımlar</h1>
    {chs.length > 1 ? <div className="tabs" role="navigation" aria-label="Kanal"><Link href={href(place)} aria-current={!ch ? "page" : undefined}>Tüm kanallar</Link>{chs.map((c) => <Link key={c.id} href={href(place, c.id)} aria-current={ch?.id === c.id ? "page" : undefined}>{c.name}</Link>)}</div> : null}
    <div className="tabs" role="navigation" aria-label="Platform"><Link href={href(undefined, ch?.id)} aria-current={!place ? "page" : undefined}>Tüm platformlar</Link>{PLATFORMS.map((p) => <Link key={p} href={href(p, ch?.id)} aria-current={place === p ? "page" : undefined}>{PLATFORM[p]}</Link>)}</div>
    <h2>Platform toplamları</h2>
    <div className="table"><table><thead><tr><th>Platform</th><th className="num">Gönderi</th><th className="num">İzlenme</th><th className="num">Beğeni</th><th className="num">Yorum</th><th className="num">Paylaşım</th></tr></thead><tbody>
      {PLATFORMS.filter((p) => !place || p === place).map((p) => { const l = all.filter((r) => r.platform === p); return <tr key={p}><td>{PLATFORM[p]}</td><td className="num">{n(l.length)}</td><td className="num">{n(sum(l, "views"))}</td><td className="num">{n(sum(l, "likes"))}</td><td className="num">{n(sum(l, "comments"))}</td><td className="num">{n(sum(l, "shares"))}</td></tr>; })}
    </tbody></table></div>
    <h2>Gönderiler</h2>
    {rows.length ? <div className="table"><table><thead><tr><th>Video</th><th>Platform</th><th>Tarih</th><th>Link</th><th className="num">İzlenme</th><th className="num">Beğeni</th><th className="num">Yorum</th></tr></thead><tbody>
      {rows.slice((page - 1) * SIZE, page * SIZE).map((r) => <tr key={r.id}><td><Link href={`/videolar/${r.video_id}`}>{r.title}</Link></td><td>{PLATFORM[r.platform]}</td><td>{when(r.published_at)}</td><td>{r.url ? <a href={r.url} target="_blank" rel="noreferrer noopener">Aç</a> : <span className="soft">Yok</span>}</td>
        {r.external_id ? <><td className="num">{n(r.views)}</td><td className="num">{n(r.likes)}</td><td className="num">{n(r.comments)}</td></> : <td className="num soft" colSpan={3}>İstatistik alınamıyor</td>}</tr>)}
    </tbody></table></div> : <p className="soft">{place || ch ? "Bu seçime uyan yayınlanmış gönderi yok." : "Henüz yayınlanmış gönderi yok. Paylaşılan videolar linkleri ve istatistikleriyle burada listelenir."}</p>}
    <Pager page={page} last={last} href={(p) => { const h = href(place, ch?.id); return `${h}${h.includes("?") ? "&" : "?"}sayfa=${p}`; }} />
    <p className="soft small" style={{ marginTop: 14 }}>İstatistikler bağlı hesaplardan yaklaşık 3 saatte bir, ilk 30 gün boyunca alınır. Elle paylaşılan TikTok ve Instagram gönderilerinin istatistiği alınamaz; YouTube ve X için gönderi linkini girmek yeterlidir.</p>
  </>);
}
