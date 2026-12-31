import fs from "node:fs";
import path from "node:path";
import { VIDEOS } from "@/src/core/paths";
import type { Post, Video } from "@/src/core/types";
import { caption, connected } from "@/src/publish/platforms";
import { changePlan, retryPost, saveLink } from "./actions";
import { ActionForm, Copy, Submit } from "./client";
import { PLATFORM, POST_STATUS, n, when } from "./lib";

function credits(id: number): { credits: string[]; aiImages: boolean } {
  try { return JSON.parse(fs.readFileSync(path.join(VIDEOS, String(id), "kunye.json"), "utf8")); } catch { return { credits: [], aiImages: false }; }
}

export function PostRow({ p, v }: { p: Post; v: Video }) {
  const body = caption({ description: v.description, hashtags: v.hashtags, ...credits(v.id) });
  const text = p.platform === "x" ? v.x_text : p.platform === "tiktok" ? `${v.title}\n\n${body}` : body;
  const manual = p.status === "elle" || p.status === "hata";
  const hidden = <input type="hidden" name="id" value={p.id} />;
  return (
    <div className="post">
      <div className="row"><b>{PLATFORM[p.platform]}</b><span className={p.status === "hata" ? "bad" : p.status === "yayinda" ? "ok" : "soft"}>{POST_STATUS[p.status]}</span>
        <span className="soft">{when(p.published_at ?? p.scheduled_at)}</span>{p.url ? <a href={p.url} target="_blank" rel="noreferrer noopener">Gönderiyi aç</a> : null}
        {p.status === "yayinda" && p.external_id ? <span className="soft">{n(p.views)} izlenme, {n(p.likes)} beğeni, {n(p.comments)} yorum</span> : null}</div>
      {p.error ? <p className="bad small" style={{ overflowWrap: "anywhere" }}>{p.error}</p> : null}
      {manual ? (<>
        <pre className="copy">{text}</pre>
        <div className="row">
          <a className="btn" href={`/api/dosya/${v.id}/video?indir=1`}>Videoyu indir</a>
          {p.platform === "youtube" ? <Copy text={v.title}>Başlığı kopyala</Copy> : null}<Copy text={text}>Metni kopyala</Copy>
          {connected(p.platform, v.channel_id) ? <ActionForm action={retryPost}>{hidden}<Submit confirm={p.uncertain ? "Hesabı kontrol ettim, paylaş" : undefined}>{p.status === "hata" ? "Tekrar dene" : "Otomatik paylaş"}</Submit></ActionForm> : null}
        </div>
        {p.platform === "tiktok" ? <p className="small soft" style={{ marginTop: 8 }}>TikTok'ta yüklerken “Yapay zeka ile oluşturuldu” etiketini açın.</p> : null}
      </>) : null}
      {manual ? <LinkForm p={p} button="Paylaştım" /> : p.status === "yayinda" ? <details className="small" style={{ marginTop: 6 }}><summary className="soft">{p.url ? "Linki düzelt" : "Link ekle"}</summary><LinkForm p={p} button="Linki kaydet" /></details> : null}
    </div>
  );
}
const LinkForm = ({ p, button }: { p: Post; button: string }) => (
  <ActionForm action={saveLink} className="row" style={{ marginTop: 10 }}>
    <input type="hidden" name="id" value={p.id} />
    <input name="url" inputMode="url" defaultValue={p.url ?? ""} aria-label={`${PLATFORM[p.platform]} gönderi linki`} placeholder="Gönderi linki (isteğe bağlı)" style={{ width: 300, maxWidth: "100%" }} />
    <Submit>{button}</Submit>
  </ActionForm>
);

const local = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
export function PlanControls({ v, posts }: { v: Video; posts: Post[] }) {
  const waiting = posts.filter((p) => p.status === "bekliyor" || p.status === "elle");
  const cancellable = waiting.length || posts.some((p) => p.status === "hata" && !p.uncertain);
  if (!cancellable) return null;
  return (
    <ActionForm action={changePlan} className="row" key={waiting[0]?.scheduled_at} style={{ marginBottom: 6 }}>
      <input type="hidden" name="id" value={v.id} />
      {waiting.length ? <><input type="datetime-local" name="at" defaultValue={local(waiting[0].scheduled_at)} aria-label="Paylaşım zamanı" style={{ width: 220 }} /><Submit name="intent" value="saat">Saati değiştir</Submit></> : null}
      <Submit name="intent" value="iptal" confirm="Eminim, iptal et">Planı iptal et</Submit>
    </ActionForm>
  );
}
