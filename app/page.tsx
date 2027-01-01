import Link from "next/link";
import { allSeries, channels, db, localDay, topicStats, topics, videos } from "@/src/core/db";
import { retryVideo, toggleChannel } from "./actions";
import { ActionForm, Submit } from "./client";
import { label, n, when } from "./lib";
import { Dot, Place, PlanState, Progress, RequestBox } from "./parts";

function dailyGain() {
  const rows = db().prepare("SELECT post_id, day, views FROM stat_history ORDER BY post_id, day").all() as { post_id: number; day: string; views: number }[];
  const gain = new Map<string, number>();
  rows.forEach((r, i) => {
    const prev = rows[i - 1]?.post_id === r.post_id ? rows[i - 1].views : 0;
    gain.set(r.day, (gain.get(r.day) ?? 0) + Math.max(0, r.views - prev));
  });
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 13 + i);
    return { label: d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" }), value: gain.get(localDay(d)) ?? 0 };
  });
}

export default function Home() {
  const active = videos(["uretiliyor", "sirada", "plan_bekliyor", "durduruldu"]).reverse().sort((a, b) => Number(b.status === "uretiliyor") - Number(a.status === "uretiliyor")), failed = videos("hata");
  const planning = allSeries().filter((s) => s.plan !== "hazir");
  const count = (sql: string, ...a: string[]) => (db().prepare(`SELECT count(*) n FROM ${sql}`).get(...a) as { n: number }).n;
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  const failedPosts = count("posts WHERE status = 'hata'"), manual = count("posts WHERE status = 'elle'");
  const total = db().prepare("SELECT coalesce(sum(views), 0) views, coalesce(sum(likes), 0) likes, coalesce(sum(comments), 0) comments FROM posts").get() as { views: number; likes: number; comments: number };
  const days = dailyGain(), max = Math.max(1, ...days.map((d) => d.value));
  const logs = db().prepare("SELECT * FROM log ORDER BY id DESC LIMIT 12").all() as { id: number; at: string; level: string; video_id: number | null; message: string }[];
  const chs = channels(), list = topics(), stats = topicStats();
  return (
    <>
      <h1>Bugün</h1>
      <div className="stats">
        <Link href="/onay"><span className="big">{count("videos WHERE status = 'onay_bekliyor'")}</span>onay bekliyor</Link>
        <div><span className="big">{count("videos WHERE created_at >= ?", midnight.toISOString())}</span>bugünkü video</div>
        <Link href="/takvim"><span className="big">{manual}</span>elle paylaşılacak</Link>
        <Link href={failed.length ? "/videolar?durum=hata" : "/takvim"}><span className={`big ${failed.length + failedPosts ? "bad" : ""}`}>{failed.length + failedPosts}</span>hata</Link>
      </div>

      <div style={{ marginTop: 24 }}><RequestBox /></div>

      {active.length || planning.length ? (<><h2>Üretim</h2><div className="table"><table><tbody>
        {planning.map((s) => <tr key={`s${s.id}`}><td><Link href={`/seri/${s.id}`}>{s.name}</Link></td><td><PlanState s={s} /></td></tr>)}
        {active.slice(0, 12).map((v) => (
          <tr key={v.id}><td><Place v={v} /><Link href={`/videolar/${v.id}`}>{label(v)}</Link>{v.error ? <div className="small soft">{v.error}</div> : null}{v.status === "sirada" ? null : <div className="small"><Link href={`/videolar/${v.id}/ekip`}>{v.status === "plan_bekliyor" ? "Planı oku" : "Ekibi izle"}</Link></div>}</td>
            <td style={{ width: 260 }}><Progress v={v} /></td></tr>
        ))}
      </tbody></table></div>{active.length > 12 ? <p className="small soft" style={{ marginTop: 8 }}>Sırada {n(active.length - 12)} video daha var. <Link href="/videolar?durum=sirada">Hepsini gör</Link></p> : null}</>) : null}

      {failed.length ? (<><h2>Üretilemeyenler</h2><div className="table"><table><tbody>
        {failed.slice(0, 10).map((v) => (
          <tr key={v.id}><td><Link href={`/videolar/${v.id}`}>{label(v)}</Link><div className="small bad">{v.error}</div></td>
            <td style={{ width: 160 }}><ActionForm action={retryVideo}><input type="hidden" name="id" value={v.id} /><Submit>Tekrar dene</Submit></ActionForm></td></tr>
        ))}
      </tbody></table></div></>) : null}

      <h2>Konular</h2>
      <div className="topicgrid">{list.map((t) => { const s = stats.get(t.id)!; return (
        <Link key={t.id} href={`/konu/${t.id}`}><b><Dot t={t} />{t.name}</b><span className="soft small">{chs.length > 1 ? `${chs.find((c) => c.id === t.channel_id)?.name}. ` : ""}{s.videos ? `${n(s.videos)} video, ${n(s.views)} izlenme` : "Henüz video yok"}</span>{s.waiting ? <span className="badge onay_bekliyor">{s.waiting} onay bekliyor</span> : null}</Link>); })}
        <Link className="new" href="/konu/yeni"><b>Yeni konu</b><span className="soft small">Kendi promptu, rengi ve tasarımıyla</span></Link></div>

      <h2>Otomatik çalışma</h2>
      <div className="panel">{chs.map((c) => { const daily = list.filter((t) => t.channel_id === c.id && t.daily); return (
        <div key={c.id} className="post">
          {chs.length > 1 ? <h3>{c.name}</h3> : null}
          <div className="row">
            {(["production_on", "auto_publish"] as const).map((f) => (
              <ActionForm key={f} action={toggleChannel}>
                <input type="hidden" name="id" value={c.id} /><input type="hidden" name="field" value={f} /><input type="hidden" name="value" value={c[f] ? "0" : "1"} />
                <Submit className={c[f] ? "main" : ""} role="switch" aria-checked={c[f]}>{f === "production_on" ? "Günlük üretim" : "Otomatik paylaşım"}: {c[f] ? "açık" : "kapalı"}</Submit>
              </ActionForm>
            ))}
          </div>
          <p className="soft small" style={{ margin: "10px 0 0" }}>{daily.length ? `Günlük üretim günde ${c.daily_count} videoyu sırayla şu konulardan yapar: ${daily.map((t) => t.name).join(", ")}.` : <span className="bad">Günlük üretime katılan konu yok. Bir konunun ayarlarından açın.</span>} {c.auto_publish ? "Kontrolden geçen videolar onay beklemeden planlanır." : "Her video onayınızı bekler."}</p>
        </div>); })}</div>

      <h2>İzlenme</h2>
      <div className="panel">
        <div className="row" style={{ gap: 28, marginBottom: 26 }}>
          <span><b className="big">{n(total.views)}</b> izlenme</span><span><b className="big">{n(total.likes)}</b> beğeni</span><span><b className="big">{n(total.comments)}</b> yorum</span>
        </div>
        {days.some((d) => d.value) ? (<>
          <div className="chart" aria-label="Son 14 günde kazanılan izlenme">
            {days.map((d, i) => (
              <div className="day" key={d.label} tabIndex={0}><span className="tip">{d.label}: {n(d.value)}</span><div className="bar" style={{ height: `${(d.value / max) * 125}px` }} /><span className="lab">{i % 3 === 1 ? d.label : "\u00a0"}</span></div>
            ))}
          </div>
          <details><summary className="small soft">Tablo olarak göster</summary><table><tbody>{days.map((d) => <tr key={d.label}><td>{d.label}</td><td className="num">{n(d.value)}</td></tr>)}</tbody></table></details>
        </>) : <p className="soft">Hesaplar bağlanıp ilk video yayınlanınca günlük izlenmeler burada görünür.</p>}
      </div>

      {logs.length ? (<><h2>Son olaylar</h2><div className="table"><table><tbody>
        {logs.map((l) => <tr key={l.id}><td className="soft small" style={{ whiteSpace: "nowrap" }}>{when(l.at)}</td><td className={l.level === "hata" ? "bad" : ""} style={{ overflowWrap: "anywhere" }}>{l.video_id ? `#${l.video_id} ` : ""}{l.message}</td></tr>)}
      </tbody></table></div></>) : null}
    </>
  );
}
