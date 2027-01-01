import Link from "next/link";
import { Suspense } from "react";
import { channels, services } from "@/src/core/db";
import { accountKey, has, type AccountKey, type SecretKey } from "@/src/core/secrets";
import { addService, removeService, saveSecret, tryService } from "../actions";
import { ActionForm, Submit } from "../client";
import { CodexPanel } from "./codex";

const Key = ({ k, label }: { k: SecretKey; label: string }) => (
  <ActionForm action={saveSecret} className="row" reset>
    <input type="hidden" name="key" value={k} />
    <label style={{ flex: "1 1 300px" }}>{label} {has(k) ? <span className="ok small">kayıtlı</span> : <span className="soft small">girilmedi</span>}
      <input name="value" type="password" autoComplete="off" spellCheck={false} placeholder={has(k) ? "Değiştirmek için yenisini girin" : ""} /></label>
    <span style={{ alignSelf: "flex-end" }}><Submit>Kaydet</Submit></span>
  </ActionForm>
);
export default async function Page({ searchParams }: { searchParams: Promise<{ mesaj?: string; hata?: string; kanal?: string }> }) {
  const { mesaj, hata, kanal } = await searchParams;
  const all = channels();
  const c = all.find((x) => String(x.id) === kanal) ?? all[0];
  const acc = (k: AccountKey) => accountKey(c.id, k);
  const canYoutube = has("YOUTUBE_CLIENT_ID") && has("YOUTUBE_CLIENT_SECRET"), youtube = canYoutube && has(acc("YOUTUBE_REFRESH_TOKEN"));
  return (<><h1>Bağlantılar</h1>
    {mesaj ? <div className="msg" role="status">{mesaj}</div> : null}{hata ? <div className="msg" role="alert" style={{ background: "var(--bad-bg)" }}>{hata}</div> : null}
    <p className="soft">Anahtarlar yalnızca bu bilgisayardaki .env dosyasında durur ve kaydedildikten sonra burada gösterilmez. Silmek için boş kaydedin.</p>
    <h2>Üretim</h2>
    <div className="panel stack">
      <Key k="CLAUDE_CODE_OAUTH_TOKEN" label="Claude setup token" />
      <p className="small soft">Terminalde “claude setup-token” çalıştırıp çıkan değeri yapıştırın. Boşsa bu bilgisayardaki Claude Code oturumu kullanılır.</p>
      <Suspense fallback={<p className="soft">Codex durumu soruluyor…</p>}><CodexPanel /></Suspense>
      <Key k="OPENAI_API_KEY" label="OpenAI API anahtarı (isteğe bağlı, görsel başına ücretli)" />
      <Key k="PEXELS_API_KEY" label="Pexels API anahtarı (telifsiz video ve fotoğraf, ücretsiz)" />
      <Key k="PIXABAY_API_KEY" label="Pixabay API anahtarı (telifsiz video ve fotoğraf, ücretsiz)" />
      <p className="small soft">Ücretsiz üye olup anahtarı <a href="https://www.pexels.com/api/" target="_blank" rel="noreferrer">pexels.com/api</a> ve <a href="https://pixabay.com/api/docs/" target="_blank" rel="noreferrer">pixabay.com/api/docs</a> sayfalarından alın. Pixabay tek başına yeter; Pexels 1 Ocak 2027'de yeni anahtar vermiyordu, açılınca eklerseniz daha çok görüntü bulunur. Anahtar yoksa Wikimedia ve Openverse aranır.</p>
      <Key k="ELEVENLABS_API_KEY" label="ElevenLabs API anahtarı (sonra etkinleştirilecek)" />
      <Key k="ELEVENLABS_VOICE_ID" label="ElevenLabs ses kimliği (Voice ID)" />
    </div>
    <h2>Başka yapay zeka servisleri</h2>
    <div className="panel">
      <p className="soft">OpenAI uyumlu her servis eklenebilir. Çoğu servis belgelerinde bu adresi “OpenAI compatible” başlığıyla verir.</p>
      {services().map((s) => (
        <div className="post row" key={s.id} style={{ justifyContent: "space-between" }}>
          <div style={{ flex: "1 1 260px", overflowWrap: "anywhere" }}><b>{s.name}</b><div className="soft small">{s.kind === "metin" ? "Senaryo" : "Görsel"}, {s.model}, {s.base_url}</div></div>
          <ActionForm action={tryService}><input type="hidden" name="id" value={s.id} /><Submit>Dene</Submit></ActionForm>
          <ActionForm action={removeService}><input type="hidden" name="id" value={s.id} /><Submit confirm="Eminim, sil">Sil</Submit></ActionForm>
        </div>
      ))}
      <ActionForm action={addService} className="form" reset style={{ marginTop: 16 }}>
        <div className="cols">
          <label>Servis adı<input name="name" /></label>
          <label>İşi<select name="kind" defaultValue="metin"><option value="metin">Senaryo yazma</option><option value="gorsel">Görsel üretme</option></select></label>
          <label>Model<input name="model" /></label>
        </div>
        <div className="cols"><label>Adres<input name="base_url" placeholder="https://api.ornek.com/v1" /></label><label>API anahtarı<input name="key" type="password" autoComplete="off" /></label></div>
        <div><Submit>Servis ekle</Submit></div>
      </ActionForm>
    </div>
    <h2>Sosyal medya uygulamaları</h2>
    <div className="panel stack">
      <p className="soft">Uygulama anahtarları tüm kanallarda ortaktır.</p>
      <ol style={{ margin: 0, paddingLeft: 20 }}><li>YouTube: Google Cloud Console'da proje açıp YouTube Data API v3'ü etkinleştirin. OAuth izin ekranının yayın durumunu “In production” yapın; “Testing” durumunda izin 7 günde bir düşer.</li><li>“Web application” türünde OAuth istemcisi açın, yönlendirme adresi olarak http://127.0.0.1:4300/api/youtube yazın.</li><li>X: Developer Console'da uygulama açıp izni “Read and write” yapın. Paylaşım ücretlidir.</li></ol>
      <Key k="YOUTUBE_CLIENT_ID" label="YouTube istemci kimliği (Client ID)" /><Key k="YOUTUBE_CLIENT_SECRET" label="YouTube istemci gizli anahtarı (Client secret)" />
      <Key k="X_API_KEY" label="X API key" /><Key k="X_API_SECRET" label="X API key secret" />
    </div>
    <h2>Kanal hesapları</h2>
    {all.length > 1 ? <div className="tabs" role="navigation" aria-label="Kanal">{all.map((x) => <Link key={x.id} scroll={false} href={`/baglantilar?kanal=${x.id}`} aria-current={x.id === c.id ? "page" : undefined}>{x.name}</Link>)}</div> : null}
    <div className="panel stack" key={c.id}>
      <h3>YouTube</h3>
      <div className="row">{canYoutube ? <a className="btn main" href={`/api/youtube?kanal=${c.id}`}>{youtube ? "YouTube'u yeniden bağla" : "YouTube'u bağla"}</a> : <span className="soft">Önce yukarıdaki YouTube uygulama anahtarlarını kaydedin.</span>}<span className={youtube ? "ok" : "soft"}>{youtube ? "Bağlı" : "Bağlı değil"}</span></div>
      <h3>Instagram</h3>
      <p className="soft">Hesap profesyonel (İşletme veya İçerik Üretici) olmalı ve bir Facebook Sayfasına bağlanmalı. Meta for Developers'ta uygulama açıp instagram_basic, instagram_content_publish, instagram_manage_insights ve instagram_manage_comments izinli, uzun ömürlü erişim anahtarı alın.</p>
      <Key k={acc("INSTAGRAM_USER_ID")} label="Instagram kullanıcı kimliği (sayı)" /><Key k={acc("INSTAGRAM_ACCESS_TOKEN")} label="Instagram erişim anahtarı" />
      <h3>X</h3>
      <Key k={acc("X_ACCESS_TOKEN")} label="X access token" /><Key k={acc("X_ACCESS_SECRET")} label="X access token secret" />
      <h3>TikTok</h3>
      <p style={{ margin: 0 }}>Elle paylaşılır. Onayladığınız videolar Takvim sayfasında indirme ve metin kopyalama düğmeleriyle hazır bekler.</p>
    </div></>);
}
