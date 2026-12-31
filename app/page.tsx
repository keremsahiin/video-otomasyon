import Link from "next/link";
import { channels, db, localDay, videos } from "@/src/core/db";
import { newVideo, retryVideo, toggleChannel } from "./actions";
import { ActionForm, Submit } from "./client";
import { STEP, label, n, when } from "./lib";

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
  const active = videos(["uretiliyor", "sirada"]).reverse(), failed = videos("hata");
  const count = (sql: string, ...a: string[]) => (db().prepare(`SELECT count(*) n FROM ${sql}`).get(...a) as { n: number }).n;
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  const failedPosts = count("posts WHERE status = 'hata'"), manual = count("posts WHERE status = 'elle'");
  const total = db().prepare("SELECT coalesce(sum(views), 0) views, coalesce(sum(likes), 0) likes, coalesce(sum(comments), 0) comments FROM posts").get() as { views: number; likes: number; comments: number };
  const days = dailyGain(), max = Math.max(1, ...days.map((d) => d.value));
  const logs = db().prepare("SELECT * FROM log ORDER BY id DESC LIMIT 12").all() as { id: number; at: string; level: string; video_id: number | null; message: string }[];
  return (
    <>
      <h1>Bugün</h1>
      <div className="stats">
        <Link href="/onay"><span className="big">{count("videos WHERE status = 'onay_bekliyor'")}</span>onay bekliyor</Link>
        <div><span className="big">{count("videos WHERE created_at >= ?", midnight.toISOString())}</span>bugünkü video</div>
        <Link href="/takvim"><span className="big">{manual}</span>elle paylaşılacak</Link>
        <Link href="/takvim"><span className={`big ${failed.length + failedPosts ? "bad" : ""}`}>{failed.length + failedPosts}</span>hata</Link>
      </div>

      {channels().map((c) => (
        <section key={c.id}>
          <h2>{c.name}</h2>
          <div className="panel stack">
            <div className="row">
              {(["production_on", "auto_publish"] as const).map((f) => (
                <ActionForm key={f} action={toggleChannel}>
                  <input type="hidden" name="id" value={c.id} /><input type="hidden" name="field" value={f} /><input type="hidden" name="value" value={c[f] ? "0" : "1"} />
                  <Submit className={c[f] ? "main" : ""} role="switch" aria-checked={c[f]}>{f === "production_on" ? "Günlük üretim" : "Otomatik paylaşım"}: {c[f] ? "açık" : "kapalı"}</Submit>
                </ActionForm>
              ))}
              <span className="soft">{c.auto_publish ? "Kontrolden geçen videolar onay beklemeden planlanır." : "Her video onayınızı bekler."}</span>
            </div>
            <ActionForm action={newVideo} className="row" reset>
              <input type="hidden" name="channel_id" value={c.id} />
              <input name="topic" maxLength={500} aria-label="Video konusu" placeholder="Konu yazın veya boş bırakın, sistem seçsin" style={{ flex: "1 1 280px", width: "auto" }} />
              <Submit>Video üret</Submit>
            </ActionForm>
          </div>
        </section>
      ))}

      {active.length ? (<><h2>Üretim</h2><div className="table"><table><tbody>
        {active.slice(0, 12).map((v) => (
          <tr key={v.id}><td><Link href={`/videolar/${v.id}`}>{label(v)}</Link>{v.error ? <div className="small soft">{v.error}</div> : null}</td>
            <td style={{ whiteSpace: "nowrap" }}>{v.status === "uretiliyor" ? (v.step ? STEP[v.step] : "Başlıyor") : "Sırada"}</td></tr>
        ))}
      </tbody></table></div></>) : null}

      {failed.length ? (<><h2>Üretilemeyenler</h2><div className="table"><table><tbody>
        {failed.slice(0, 10).map((v) => (
          <tr key={v.id}><td><Link href={`/videolar/${v.id}`}>{label(v)}</Link><div className="small bad">{v.error}</div></td>
            <td><ActionForm action={retryVideo}><input type="hidden" name="id" value={v.id} /><Submit>Tekrar dene</Submit></ActionForm></td></tr>
        ))}
      </tbody></table></div></>) : null}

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
