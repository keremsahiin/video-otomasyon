import Link from "next/link";
import { lessons, messages } from "@/src/core/chat";
import { OPEN } from "@/src/core/crew";
import { channel, channels, video } from "@/src/core/db";
import { PEOPLE } from "@/src/core/people";
import { type Agent, CRITICS, type Message, type Role, type Video, WORKERS } from "@/src/core/types";
import { applyProposal, forgetLesson, sendMessage } from "./actions-crew";
import { ActionForm, Submit, Tail } from "./client";
import { ROLE, WHO, label } from "./lib";

const ROLES: Role[] = [...WORKERS, ...CRITICS];
const clock = (s: string) => new Date(s).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
const KIND: Partial<Record<Message["kind"], string>> = { soru: "soruyor", itiraz: "katılmıyor", karar: "karar", ders: "ders çıkardı" };
const initial = (a: Agent) => (PEOPLE[a]?.name ?? "S").slice(0, 1);

/** Tek söz. Yanıtsa, neye yanıt verildiği üstünde kısaca durur. */
function Bubble({ m, to, v }: { m: Message; to?: Message; v: Video }) {
  const mine = m.by_agent === "siz", waits = m.changes.length && !m.applied_at && OPEN.includes(v.status);
  return (
    <li className={mine ? "mine" : ""} data-kind={m.kind}>
      {mine ? null : <i className={`face ${m.by_agent}`} aria-hidden>{initial(m.by_agent)}</i>}
      <div className="bubble">
        <div className="from"><b>{WHO[m.by_agent]}</b>{mine ? null : <span className="soft"> {ROLE[m.by_agent].toLocaleLowerCase("tr")}</span>}{m.to_agent ? <span className="soft"> → {WHO[m.to_agent]}</span> : null}
          {KIND[m.kind] ? <span className={`badge ${m.kind}`}>{KIND[m.kind]}</span> : null}<time className="soft" dateTime={m.at}>{clock(m.at)}</time></div>
        {to ? <div className="re">{WHO[to.by_agent]}: {to.text}</div> : null}
        <div className="text">{m.text}</div>
        {m.changes.length ? <div className="offer"><ul>{m.changes.map((c, i) => <li key={i}><b>{WHO[c.to]}{c.scene ? `, sahne ${c.scene}` : ""}:</b> {c.text}</li>)}</ul>
          {m.applied_at ? <span className="small soft">Uygulandı</span> : waits ? <ActionForm action={applyProposal}><input type="hidden" name="message" value={m.id} /><Submit className="main">{v.status === "onay_bekliyor" ? "Uygula ve yeniden üret" : "Uygula"}</Submit></ActionForm> : null}</div> : null}
        {mine && !m.answered_at ? <div className="small soft">{m.error ? `Cevap gecikiyor: ${m.error}` : "Ekip cevap yazıyor…"}</div> : mine && m.error ? <div className="small bad">Cevap alınamadı: {m.error}</div> : null}
      </div>
    </li>
  );
}

/** Videonun ekip sohbeti; her videonunki ayrıdır. */
export function Chat({ v }: { v: Video }) {
  const list = messages(v.id), byId = new Map(list.map((m) => [m.id, m])), team = channel(v.channel_id).team;
  if (!list.length && !team) return null;
  const part = (m: Message) => `${m.round ? `${m.round}. değişiklik, ` : ""}${m.draft}. taslak`;
  return (
    <section className="chat" aria-label="Ekip sohbeti"><h2>Ekip sohbeti</h2>
      <div className="room">
        <Tail count={list.length}>{list.length ? <ol>{list.map((m, i) => [
          i && part(list[i - 1]) === part(m) ? null : <li key={`t${m.id}`} className="sep"><span>{part(m)}</span></li>,
          <Bubble key={m.id} m={m} v={v} to={m.reply_to && list[i - 1]?.id !== m.reply_to ? byId.get(m.reply_to) : undefined} />,
        ])}</ol> : <p className="soft">{v.script ? "Bu video, ekip sohbeti eklenmeden önce üretildi. Siz yazınca ekip cevap verir." : "Toplantı başlayınca ekibin konuşması burada akar."}</p>}</Tail>
        {team ? <ActionForm action={sendMessage} className="write" reset><input type="hidden" name="id" value={v.id} />
          <textarea name="text" rows={2} aria-label="Ekibe yazın" placeholder="Ekibe yazın: soru sorun veya değişiklik isteyin" />
          <select name="to" aria-label="Kime" defaultValue=""><option value="">Kim bilirse</option>{ROLES.map((r) => <option key={r} value={r}>{WHO[r]}, {ROLE[r].toLocaleLowerCase("tr")}</option>)}</select>
          <Submit className="main">Gönder</Submit></ActionForm> : null}
      </div>
    </section>
  );
}
/** Ekip sayfasında, süren videonun son sözleri. */
export function LastWords({ v }: { v: Video }) {
  const list = messages(v.id).slice(-4);
  return list.length ? <div className="chat brief"><ol>{list.map((m) => <Bubble key={m.id} m={{ ...m, changes: [] }} v={v} />)}</ol><Link href={`/videolar/${v.id}/ekip#sohbet`}>Sohbetin tamamı</Link></div> : null;
}
/** Agent'ların biten videolardan çıkardığı dersler. */
export function Lessons() {
  const list = lessons(), many = channels().length > 1;
  return <section aria-label="Deneyimler"><h2>Deneyimler</h2>
    <p className="soft">Onayladığınız veya reddettiğiniz her videodan sonra ekip kısa dersler çıkarır ve sonraki videolarda hatırlar. Yanlış bulduğunuz dersi silin.</p>
    {list.length ? <ul className="parts">{ROLES.flatMap((r) => list.filter((x) => x.agent === r)).map((x) => { const v = video(x.video_id); return (
      <li key={x.id}><div className="grow"><b>{WHO[x.agent]}</b> <span className="soft small">{ROLE[x.agent].toLocaleLowerCase("tr")}{many ? `, ${channel(x.channel_id).name}` : ""}</span><div>{x.text}</div>{v ? <Link className="small soft" href={`/videolar/${v.id}/ekip`}>{label(v)}</Link> : null}</div>
        <ActionForm action={forgetLesson}><input type="hidden" name="lesson" value={x.id} /><Submit confirm="Evet, sil">Sil</Submit></ActionForm></li>); })}</ul> : <p className="soft">Henüz ders yok.</p>}
  </section>;
}
