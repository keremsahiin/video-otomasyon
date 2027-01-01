import fs from "node:fs";
import path from "node:path";
import { VIDEOS } from "@/src/core/paths";
import { allSeries, channels, tagCounts, topics } from "@/src/core/db";
import type { Video } from "@/src/core/types";
import { organizeVideo } from "./actions-topics";
import { rejectVideo, restoreVideo, retryVideo, reviewVideo, reviseVideo } from "./actions";
import Link from "next/link";
import { ActionForm, Submit } from "./client";
import { Hold, runCount } from "./crew";
import { label } from "./lib";
import { Checks, Crew, Limits, Long, Place } from "./parts";

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

/** Süre aynı kalsa da yeniden üretilen video tarayıcıda yenilenir. */
const version = (v: Video) => { try { return Math.round(fs.statSync(path.join(VIDEOS, String(v.id), v.file!)).mtimeMs); } catch { return 0; } };

export function Review({ v }: { v: Video }) {
  const all = channels();
  const open = v.status === "onay_bekliyor";
  const busy = ["uretiliyor", "sirada", "plan_bekliyor", "durduruldu"].includes(v.status);
  const serious = v.notes.some((x) => x.startsWith("DOĞRULUK") || x.includes("SORUN:"));
  const hidden = <input type="hidden" name="id" value={v.id} />;
  return (
    <article className="review">
      {v.file ? <video key={version(v)} controls playsInline preload="metadata" poster={`/api/dosya/${v.id}/kapak?s=${version(v)}`} src={`/api/dosya/${v.id}/video?s=${version(v)}`} /> : <div className="card"><div className="cover">Video henüz hazır değil</div></div>}
      <div className="stack">
        <header><Place v={v} /><h2 style={{ margin: 0 }}>{label(v)}</h2></header>
        {all.length > 1 ? <p className="soft" style={{ margin: 0 }}>{all.find((c) => c.id === v.channel_id)?.name}</p> : null}
        {v.error ? <p className="bad" style={{ overflowWrap: "anywhere" }}>{v.error}</p> : null}
        {busy && v.revision ? <div className="soft">İstenen değişiklik: <Long text={v.revision} /></div> : null}
        {v.review?.requirements.length && !busy ? (
          <Checks list={v.review.requirements} />
        ) : <Limits list={v.limits} />}
        {v.notes.length ? <ul className={`notes ${serious ? "serious" : ""}`}>{v.notes.map((x, i) => <li key={i}>{x.replace(/^Üretim: (SORUN: )?/, "").replace(/^DOĞRULUK/, "Doğruluk sorunu")}</li>)}</ul> : null}
        {v.script && !busy ? (
          <ActionForm action={reviewVideo} className="form" key={`metin-${v.id}-${v.duration}`}>
            {hidden}
            <label>Başlık<input name="title" defaultValue={v.title} maxLength={100} /></label>
            <label>Açıklama<textarea name="description" defaultValue={v.description} /></label>
            <label>Yayın etiketleri (#)<input name="hashtags" defaultValue={v.hashtags.join(" ")} /></label>
            <label>X metni<textarea name="x_text" defaultValue={v.x_text} maxLength={270} /></label>
            <div className="row">
              {open ? <Submit className="wait" name="intent" value="onayla">Onayla ve planla</Submit> : null}
              <Submit name="intent" value="kaydet">Metinleri kaydet</Submit>
            </div>
          </ActionForm>
        ) : null}
        {open ? (
          <ActionForm action={reviseVideo} className="form">
            {hidden}
            <label>Şunu değiştir<textarea name="revision" placeholder="Örnek: Açılış daha çarpıcı olsun, üçüncü sahnede liste yerine karşılaştırma kullan" /></label>
            <div><Submit>Değiştir ve yeniden üret</Submit></div>
          </ActionForm>
        ) : null}
        <div className="row">
          <Hold v={v} />
          {open || ["hata", "sirada", "durduruldu", "plan_bekliyor"].includes(v.status) ? <ActionForm action={rejectVideo}>{hidden}<Submit confirm="Eminim, reddet">Reddet</Submit></ActionForm> : null}
          {v.status === "hata" ? <ActionForm action={retryVideo}>{hidden}<Submit className="main">Tekrar dene</Submit></ActionForm> : null}
          {v.status === "sirada" && v.error ? <ActionForm action={retryVideo}>{hidden}<Submit>Şimdi dene</Submit></ActionForm> : null}
          {v.status === "reddedildi" ? <ActionForm action={restoreVideo}>{hidden}<Submit>Reddi geri al</Submit></ActionForm> : null}
        </div>
        <p style={{ margin: 0 }}><Link href={`/videolar/${v.id}/ekip`}>{v.status === "plan_bekliyor" ? "Ekibin planını oku ve onayla" : busy ? "Ekibi izle" : `Ekip geçmişi${runCount(v.id) ? ` (${runCount(v.id)} iş)` : ""}`}</Link></p>
        <Crew v={v} />
        <Organize v={v} />
        {v.script?.sources.length ? (
          <details><summary>Bilgilerin kaynakları ({v.script.sources.length})</summary>
            <ul>{v.script.sources.map((s, i) => <li key={i}>{s.claim} {/^https?:\/\//.test(s.url) ? <a href={s.url} target="_blank" rel="noreferrer noopener">{host(s.url)}</a> : null}</li>)}</ul></details>
        ) : null}
        {v.script ? <details><summary>Seslendirme metni</summary><ol>{v.script.scenes.map((s, i) => <li key={i}>{s.narration}</li>)}</ol></details> : null}
      </div>
    </article>
  );
}

/** Videonun konusu, serisi ve panel etiketleri. */
function Organize({ v }: { v: Video }) {
  const mine = topics(v.channel_id), all = allSeries(), known = tagCounts().map((t) => t.tag);
  return (
    <details><summary>Konu, seri ve etiketler</summary>
      <ActionForm key={`${v.topic_id}-${v.series_id}-${v.tags.join()}`} action={organizeVideo} className="form" style={{ marginTop: 12 }}>
        <input type="hidden" name="id" value={v.id} />
        <label>Yeri<select name="place" defaultValue={v.series_id ? `s:${v.series_id}` : `k:${v.topic_id}`}>
          {mine.map((t) => <optgroup key={t.id} label={t.name}><option value={`k:${t.id}`}>{t.name}, tekil video</option>{all.filter((s) => s.topic_id === t.id).map((s) => <option key={s.id} value={`s:${s.id}`}>{t.name} / {s.name}</option>)}</optgroup>)}
        </select></label>
        <label>Etiketler<input name="tags" list={`etiketler-${v.id}`} defaultValue={v.tags.join(", ")} placeholder="osmanlı, kuşatmalar" /></label>
        <datalist id={`etiketler-${v.id}`}>{known.map((t) => <option key={t} value={t} />)}</datalist>
        <p className="hint">Virgülle ayırın. Bu etiketler yalnız panelde gruplamak içindir, yayına çıkmaz.</p>
        <div><Submit>Yerini kaydet</Submit></div>
      </ActionForm>
    </details>
  );
}
