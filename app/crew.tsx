import Link from "next/link";
import { channel, db, video } from "@/src/core/db";
import { OPEN, isRole, isWorker, notesOf, outcome } from "@/src/core/crew";
import { type Agent, CRITICS, type Role, type Run, type Video, WORKERS } from "@/src/core/types";
import { decidePlan, meetAgain, redoWork, resumeWork, sendNote, stopWork } from "./actions-crew";
import { ActionForm, FullText, Since, Submit } from "./client";
import { JOB, ROLE, RUN, WHO, fullName, label, span, when } from "./lib";

const ROLES: Role[] = [...WORKERS, ...CRITICS];
const clock = (s: string) => new Date(s).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

/** Üretimi durdurma ve sürdürme. İstek işçiye birkaç saniyede ulaşır. */
export function Hold({ v }: { v: Video }) {
  const hidden = <input type="hidden" name="id" value={v.id} />;
  if (v.status === "durduruldu") return <ActionForm action={resumeWork}>{hidden}<Submit className="main">Sürdür</Submit></ActionForm>;
  if (v.status !== "uretiliyor" && v.status !== "sirada") return null;
  return v.hold ? <span className="soft">Durduruluyor…</span> : <ActionForm action={stopWork}>{hidden}<Submit>Durdur</Submit></ActionForm>;
}

const Doing = ({ r }: { r: Run }) => r.status === "sirada"
  ? <p className="doing soft">Sırasını bekliyor: {r.task}</p>
  : <div className="doing"><b>{r.task}</b><div className="small">{r.activity || "Başlıyor"}</div><div className="small soft"><Since at={r.started_at ?? r.at} /></div></div>;

function NoteForm({ v, agent }: { v: Video; agent: Role }) {
  const scenes = v.script?.scenes.length ?? 0;
  return (
    <details className="ask"><summary>Not yaz</summary>
      <ActionForm action={sendNote} className="form tight" reset>
        <input type="hidden" name="id" value={v.id} /><input type="hidden" name="agent" value={agent} />
        <textarea name="text" aria-label={`${ROLE[agent]} için not`} placeholder={HINT[agent]} />
        {scenes ? <select name="scene" aria-label={`${ROLE[agent]} için sahne`}><option value="0">Bütün video</option>{v.script!.scenes.map((_, i) => <option key={i} value={i + 1}>Sahne {i + 1}</option>)}</select> : null}
        <div><Submit>{v.status === "onay_bekliyor" ? "Gönder ve yeniden üret" : "Gönder"}</Submit></div>
      </ActionForm>
    </details>
  );
}
const HINT: Record<Role, string> = {
  fotograf: "Örnek: Stadyum gece ve kalabalık olsun", video: "Örnek: Daha yakın plan görüntü bul", metin: "Örnek: Açılış cümlesi daha kısa olsun", ses: "Örnek: Daha tok bir erkek sesi kullan",
  kurgu: "Örnek: Geçişler daha sert olsun", denetci1: "Örnek: Kulüp adlarının yazımına dikkat et", denetci2: "Örnek: Arkadaki görüntülerin yılını kontrol et", izleyici: "Örnek: Futboldan anlamayan biri gibi izle",
};
const RedoNow = ({ r }: { r: Run }) => (
  <details className="ask"><summary>Kes ve yeniden yaptır</summary>
    <ActionForm action={redoWork} className="form tight"><input type="hidden" name="run" value={r.id} />
      <textarea name="text" aria-label="Neyi farklı yapsın?" placeholder="Neyi farklı yapsın? Boş bırakabilirsiniz." /><div><Submit>Yeniden yaptır</Submit></div></ActionForm>
  </details>
);

/** Ekibin kartları: kim ne yapıyor, en son ne yaptı. Kısa yolda yalnız çalışan agent'lar görünür. */
export function Cards({ v, list }: { v: Video; list: Run[] }) {
  const team = channel(v.channel_id).team, seen = new Set(list.map((r) => r.agent));
  const agents: Agent[] = [...(team ? ROLES : []), ...([...(team ? [] : ROLES), "planci", "dogruluk", "gorsel", "denetci", "cizer"] as Agent[]).filter((a) => seen.has(a))];
  return <div className="crewgrid">{agents.map((a) => {
    const own = list.filter((r) => r.agent === a), live = own.filter((r) => !r.ended_at), last = own.findLast((r) => r.ended_at);
    const open = OPEN.includes(v.status) && !(v.status === "onay_bekliyor" && !isWorker(a));
    return (
      <section key={a} className={live.some((r) => r.status === "calisiyor") ? "on" : ""} aria-label={ROLE[a]}>
        <h3><i className="lamp" aria-hidden />{WHO[a]}</h3><p className="small soft">{WHO[a] === ROLE[a] ? "" : `${ROLE[a]}. `}{JOB[a]}</p>
        {live.length ? live.map((r) => <div key={r.id}><Doing r={r} />{r.claude && !r.again ? <RedoNow r={r} /> : r.again ? <p className="small soft">Kesiliyor…</p> : null}</div>)
          : <p className="doing soft">{last ? <>Boşta. Son işi: {last.task} <span className="small">({clock(last.ended_at!)}, {span(last)})</span></> : "Boşta, bu videoda henüz iş yapmadı"}</p>}
        {team && open && isRole(a) ? <NoteForm v={v} agent={a} /> : null}
      </section>);
  })}</div>;
}

/** Üretim toplantıdan sonra burada bekler; kullanıcı planı düzeltebilir. */
export function PlanForm({ v }: { v: Video }) {
  const p = v.team?.plan;
  if (v.status !== "plan_bekliyor" || !p) return null;
  const hidden = <input type="hidden" name="id" value={v.id} />;
  return (<div className="panel stack" style={{ marginBottom: 24 }}>
    <h2 style={{ margin: 0 }}>Yapım planı</h2>
    <p className="soft">Ekip bu planla çalışacak. Metinleri düzeltebilirsiniz; onaylayınca üretim sürer.</p>
    <ActionForm key={p.summary} action={decidePlan} className="form">{hidden}
      <label>Video nasıl olacak?<textarea name="summary" defaultValue={p.summary} /></label>
      <div className="cols wide">{ROLES.map((r) => <label key={r}>{ROLE[r]}<textarea name={r} defaultValue={p.tasks[r]} /></label>)}</div>
      <div><Submit className="wait">Planı onayla</Submit></div>
    </ActionForm>
    <ActionForm action={meetAgain} className="form">{hidden}
      <label>Planı beğenmediniz mi?<textarea name="text" placeholder="Örnek: Sıralama beşinciden birinciye gitsin, sonda grafik olsun" /></label>
      <div><Submit>Toplantıyı yinele</Submit></div>
    </ActionForm>
  </div>);
}

export function Notes({ v }: { v: Video }) {
  const list = notesOf(v.id);
  return list.length ? (<><h2>Notlarınız</h2><ul className="parts">{list.map((n) => { const o = outcome(v, n); return (
    <li key={n.id}><div className="grow"><b>{fullName(n.agent)}{n.scene ? `, sahne ${n.scene}` : ""}</b><div>{n.text}</div>{o.why ? <div className="small soft">{o.why}</div> : null}</div><span className="small soft">{when(n.at)}</span>
      <span className={`badge ${{ uygulandi: "yayinda", eksik: "hata", sirada: "", iletildi: "", belirsiz: "" }[o.state]}`}>{{ sirada: "Sırada", iletildi: "İletildi", uygulandi: "Uygulandı", eksik: "Eksik kaldı", belirsiz: "Emin olunamadı" }[o.state]}</span></li>); })}</ul></>) : null;
}

function Row({ r, v, team }: { r: Run; v: Video; team: boolean }) {
  if (r.agent === "siz") return <li className="mine"><span className="small soft">{clock(r.at)}</span><div><b>{r.task}</b>{r.result ? <div className="said">{r.result}</div> : null}</div></li>;
  const redo = team && isWorker(r.agent) && r.claude && r.status === "bitti" && OPEN.includes(v.status);
  return (
    <li><span className="small soft">{clock(r.started_at ?? r.at)}</span>
      <details><summary><b>{fullName(r.agent)}:</b> {r.task} <span className="small soft">{r.ended_at ? span(r) : <Since at={r.started_at ?? r.at} />}</span>{r.status === "bitti" ? null : <span className={`badge ${r.status === "hata" ? "hata" : r.status === "calisiyor" ? "uretiliyor" : ""}`}>{RUN[r.status]}</span>}</summary>
        <div className="body">{r.result || r.activity ? <div className={`said ${r.status === "hata" ? "bad" : ""}`}>{r.result || r.activity}</div> : <p className="soft">Yazılı sonucu yok.</p>}
          {r.claude || r.agent === "cizer" ? <FullText run={r.id} done={Boolean(r.ended_at)} /> : null}
          {redo ? <details className="ask"><summary>Bu işi yeniden yaptır</summary><ActionForm action={sendNote} className="form tight" reset><input type="hidden" name="id" value={v.id} /><input type="hidden" name="agent" value={r.agent} /><input type="hidden" name="redo" value="1" />
            <textarea name="text" aria-label="Neyi farklı yapsın?" placeholder="Neyi farklı yapsın? Boş bırakabilirsiniz." /><div><Submit>{v.status === "onay_bekliyor" ? "Yeniden yaptır ve üret" : "Yeniden yaptır"}</Submit></div></ActionForm></details> : null}
        </div></details></li>
  );
}
/** Videonun bütün agent işleri; her taslak ayrı başlıkta, en yenisi üstte ve açık. */
export function History({ v, list }: { v: Video; list: Run[] }) {
  const team = channel(v.channel_id).team, groups = [...Map.groupBy(list, (r) => `${r.round}-${r.draft}`).values()].reverse();
  const title = (r: Run) => `${r.round ? `${r.round}. değişiklik, ` : ""}${r.draft}. taslak`;
  return <section className="history"><h2>Geçmiş</h2>{groups.length ? groups.map((g, i) => {
    const work = g.filter((r) => r.agent !== "siz");
    return <details key={`${g[0].round}-${g[0].draft}`} className="turn" open={!i}><summary><h3>{title(g[0])}</h3><span className="small soft">{when(g[0].at)}, {work.length} iş</span></summary><ol>{g.map((r) => <Row key={r.id} r={r} v={v} team={team} />)}</ol></details>;
  }) : <p className="soft">{v.script ? "Bu video, agent işleri kaydedilmeye başlamadan önce üretildi. Taslakları ve yorumları video sayfasındaki “Ekip çalışması” bölümünde." : "Üretim başlayınca agent'ların işleri burada sıralanır."}</p>}</section>;
}
/** Bütün videoların son işleri; her satır kendi videosuna gider. */
export function Recent({ list }: { list: Run[] }) {
  return list.length ? <div className="table"><table><tbody>{list.map((r) => { const v = video(r.video_id)!; return (
    <tr key={r.id}><td className="soft small" style={{ whiteSpace: "nowrap", width: 1 }}>{when(r.started_at ?? r.at)}</td><td><b>{fullName(r.agent)}:</b> {r.task}{r.status === "bitti" ? null : <> <span className={`badge ${r.status === "hata" ? "hata" : ""}`}>{RUN[r.status]}</span></>}<div className="small"><Link href={`/videolar/${v.id}/ekip`}>{label(v)}</Link></div></td><td className="num soft small">{r.ended_at ? span(r) : ""}</td></tr>); })}</tbody></table></div>
    : <p className="soft">Henüz kayıtlı agent işi yok. Yeni bir video üretilince burada sıralanır.</p>;
}
export const runCount = (id: number) => (db().prepare("SELECT count(*) n FROM agent_runs WHERE video_id = ? AND agent <> 'siz'").get(id) as { n: number }).n;
