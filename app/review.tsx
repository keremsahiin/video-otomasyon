import fs from "node:fs";
import path from "node:path";
import { VIDEOS } from "@/src/core/paths";
import { channels } from "@/src/core/db";
import type { Video } from "@/src/core/types";
import { rejectVideo, restoreVideo, retryVideo, reviewVideo, reviseVideo } from "./actions";
import { ActionForm, Submit } from "./client";
import { label } from "./lib";

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

/** Süre aynı kalsa da yeniden üretilen video tarayıcıda yenilenir. */
const version = (v: Video) => { try { return Math.round(fs.statSync(path.join(VIDEOS, String(v.id), v.file!)).mtimeMs); } catch { return 0; } };

export function Review({ v }: { v: Video }) {
  const all = channels();
  const open = v.status === "onay_bekliyor";
  const busy = v.status === "uretiliyor" || v.status === "sirada";
  const serious = v.notes.some((x) => x.startsWith("DOĞRULUK") || x.includes("SORUN:"));
  const hidden = <input type="hidden" name="id" value={v.id} />;
  return (
    <article className="review">
      {v.file ? <video key={version(v)} controls playsInline preload="metadata" poster={`/api/dosya/${v.id}/kapak?s=${version(v)}`} src={`/api/dosya/${v.id}/video?s=${version(v)}`} /> : <div className="card"><div className="cover">Video henüz hazır değil</div></div>}
      <div className="stack">
        <h2 style={{ margin: 0 }}>{label(v)}</h2>
        {all.length > 1 ? <p className="soft" style={{ margin: 0 }}>{all.find((c) => c.id === v.channel_id)?.name}</p> : null}
        {v.error ? <p className="bad" style={{ overflowWrap: "anywhere" }}>{v.error}</p> : null}
        {busy && v.revision ? <p className="soft">İstenen değişiklik: {v.revision}</p> : null}
        {v.notes.length ? <ul className={`notes ${serious ? "serious" : ""}`}>{v.notes.map((x, i) => <li key={i}>{x.replace(/^Üretim: (SORUN: )?/, "").replace(/^DOĞRULUK/, "Doğruluk sorunu")}</li>)}</ul> : null}
        {v.script && !busy ? (
          <ActionForm action={reviewVideo} className="form" key={`metin-${v.id}-${v.duration}`}>
            {hidden}
            <label>Başlık<input name="title" defaultValue={v.title} maxLength={100} /></label>
            <label>Açıklama<textarea name="description" defaultValue={v.description} /></label>
            <label>Etiketler<input name="hashtags" defaultValue={v.hashtags.join(" ")} /></label>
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
          {open || v.status === "hata" || v.status === "sirada" ? <ActionForm action={rejectVideo}>{hidden}<Submit confirm="Eminim, reddet">Reddet</Submit></ActionForm> : null}
          {v.status === "hata" ? <ActionForm action={retryVideo}>{hidden}<Submit className="main">Tekrar dene</Submit></ActionForm> : null}
          {v.status === "sirada" && v.error ? <ActionForm action={retryVideo}>{hidden}<Submit>Şimdi dene</Submit></ActionForm> : null}
          {v.status === "reddedildi" ? <ActionForm action={restoreVideo}>{hidden}<Submit>Reddi geri al</Submit></ActionForm> : null}
        </div>
        {v.script?.sources.length ? (
          <details><summary>Bilgilerin kaynakları ({v.script.sources.length})</summary>
            <ul>{v.script.sources.map((s, i) => <li key={i}>{s.claim} {/^https?:\/\//.test(s.url) ? <a href={s.url} target="_blank" rel="noreferrer noopener">{host(s.url)}</a> : null}</li>)}</ul></details>
        ) : null}
        {v.script ? <details><summary>Seslendirme metni</summary><ol>{v.script.scenes.map((s, i) => <li key={i}>{s.narration}</li>)}</ol></details> : null}
      </div>
    </article>
  );
}
