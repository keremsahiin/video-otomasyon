import Link from "next/link";
import { channels, db, services } from "@/src/core/db";
import { PLATFORMS } from "@/src/core/types";
import { has } from "@/src/core/secrets";
import { CODEX } from "@/src/providers/codex";
import { canDraw } from "@/src/providers/visuals";
import { addChannel, removeChannel, saveChannel } from "../actions";
import { ActionForm, Submit } from "../client";
import { PLATFORM } from "../lib";

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const all = channels();
  const c = all.find((x) => String(x.id) === id) ?? all[0];
  const eleven = has("ELEVENLABS_API_KEY") && has("ELEVENLABS_VOICE_ID");
  const empty = !db().prepare("SELECT 1 FROM videos WHERE channel_id = ? LIMIT 1").get(c.id);
  const sv = services();
  return (<><h1>Kanal ayarları</h1>
    {all.length > 1 ? <div className="tabs" role="navigation" aria-label="Kanal">{all.map((x) => <Link key={x.id} href={`/kanal?id=${x.id}`} aria-current={x.id === c.id ? "page" : undefined}>{x.name}</Link>)}</div> : null}
    <ActionForm key={c.id} action={saveChannel} className="panel form">
      <input type="hidden" name="id" value={c.id} />
      <label>Kanal adı<input name="name" defaultValue={c.name} /></label>
      <label>Genel içerik promptu<textarea name="prompt" defaultValue={c.prompt} style={{ minHeight: 150 }} /></label>
      <p className="soft small" style={{ margin: "-10px 0 0" }}>Kanaldaki bütün konulara uygulanır. Konuya özel istekleri o konunun ayarlarına yazın.</p>
      <div className="cols">
        <label>En kısa süre (sn)<input name="min_seconds" inputMode="numeric" defaultValue={c.min_seconds} /></label>
        <label>En uzun süre (sn)<input name="max_seconds" inputMode="numeric" defaultValue={c.max_seconds} /></label>
        <label>Günlük video sayısı<input name="daily_count" inputMode="numeric" defaultValue={c.daily_count} /></label>
        <label>Yayın başlangıcı<input name="publish_start" type="time" defaultValue={c.publish_start} /></label>
        <label>Yayın bitişi<input name="publish_end" type="time" defaultValue={c.publish_end} /></label>
      </div>
      <fieldset><legend>Üretim ekibi</legend>
        <label className="check"><input type="checkbox" name="team" defaultChecked={c.team} />Tam ekip çalışsın</label>
        <p className="soft small" style={{ margin: "8px 0 0" }}>Sekiz agent önce isteğinizi birlikte okur, sonra herkes kendi işini yapar. İki denetçi ve bir izleyici en az üç taslağı inceler, eksikleri düzelttirir. Daha uzun sürer ve Claude üyeliğinizden daha çok harcar; kapatırsanız tek denetçili kısa yol çalışır.</p>
        <label className="check" style={{ marginTop: 12 }}><input type="checkbox" name="plan_approval" defaultChecked={c.plan_approval} />Toplantıdan sonra planı bana sor</label>
        <p className="soft small" style={{ margin: "8px 0 0" }}>Üretim, siz planı okuyup onaylayana kadar bekler. Günlük üretilen videolar da bekler. Yalnız tam ekip açıkken geçerlidir.</p>
      </fieldset>
      <fieldset><legend>Video tarzı</legend><div className="row" style={{ gap: 20 }}>
        <label className="check"><input type="checkbox" name="styles" value="grafik" defaultChecked={c.styles.includes("grafik")} />Hareketli yazı, grafik ve harita</label>
        <label className="check"><input type="checkbox" name="styles" value="foto" defaultChecked={c.styles.includes("foto")} />Telifsiz arşiv fotoğrafı</label>
        <label className="check"><input type="checkbox" name="styles" value="stok" defaultChecked={c.styles.includes("stok")} />Telifsiz stok video ve fotoğraf{has("PEXELS_API_KEY") || has("PIXABAY_API_KEY") ? "" : " (Pexels veya Pixabay anahtarı girilene kadar az bulunur)"}</label>
        <label className="check"><input type="checkbox" name="styles" value="gorsel" defaultChecked={c.styles.includes("gorsel")} />Yapay zeka sahnesi{canDraw(c) ? "" : c.image_service === CODEX ? " (Codex girişi bekliyor)" : " (OpenAI anahtarı bekliyor)"}</label>
      </div></fieldset>
      <p className="soft small" style={{ margin: "-8px 0 0" }}>Stok veya arşiv açıkken sayı, liste ve grafiklerin arkasında da gerçek görüntü akar. İkisi de kapalıysa zemin düz renk olur.</p>
      <fieldset><legend>Paylaşılacak yerler</legend><div className="row" style={{ gap: 20 }}>{PLATFORMS.map((p) => <label className="check" key={p}><input type="checkbox" name="platforms" value={p} defaultChecked={c.platforms.includes(p)} />{PLATFORM[p]}</label>)}</div></fieldset>
      <div className="cols">
        <label>Senaryoyu yazan<select name="text_service" defaultValue={c.text_service}><option value={0}>Claude</option>{sv.filter((s) => s.kind === "metin").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Görselleri üreten<select name="image_service" defaultValue={c.image_service}><option value={CODEX}>Codex (ChatGPT üyeliğinizle)</option><option value={0}>OpenAI API (ücretli)</option>{sv.filter((s) => s.kind === "gorsel").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>En çok yapay zeka sahnesi<input name="ai_scenes" inputMode="numeric" defaultValue={c.ai_scenes} /></label>
      </div>
      <p className="soft small" style={{ margin: "-8px 0 0" }}>Başka servis seçseniz de konu seçimi, araştırma ve doğruluk kontrolü Claude'da kalır. Yeni servisi Bağlantılar sayfasından ekleyin.</p>
      <div className="cols">
        <label>Seslendirme<select name="voice_provider" defaultValue={c.voice_provider}><option value="yerel">Bu bilgisayarda (ücretsiz)</option><option value="elevenlabs" disabled={!eleven}>ElevenLabs{eleven ? "" : " (anahtar bekliyor)"}</option></select></label>
        <label>Yerel ses<select name="voice_name" defaultValue={c.voice_name}>{[1, 2, 3, 4, 5].map((i) => <option key={i} value={`M${i}`}>Erkek {i}</option>)}{[1, 2, 3, 4, 5].map((i) => <option key={`f${i}`} value={`F${i}`}>Kadın {i}</option>)}</select></label>
        <label>Müzik sesi (%)<input name="music_volume" inputMode="numeric" defaultValue={Math.round(c.music_volume * 100)} /></label>
        <label>Vurgu rengi<input name="accent" type="color" defaultValue={c.accent} /></label>
      </div>
      <p className="soft small" style={{ margin: "-8px 0 0" }}>Tam ekip çalışırken yerel sesi her video için seslendirme yönetmeni seçer. Buradaki ses, ekip kapalıyken kullanılır.</p>
      <p className="soft small" style={{ margin: 0 }}>Her videoya özgün müzik üretilir; telif doğurmaz. data/muzik klasörüne kullanım hakkı sizde olan dosyaları koyarsanız onlar çalar. Müzik istemiyorsanız sesi 0 yapın.</p>
      <div><Submit className="main">Ayarları kaydet</Submit></div>
    </ActionForm>
    {all.length > 1 && empty ? <ActionForm action={removeChannel} style={{ marginTop: 16 }}><input type="hidden" name="id" value={c.id} /><Submit confirm="Eminim, kanalı sil">Kanalı sil</Submit></ActionForm> : null}
    <h2>Yeni kanal</h2>
    <ActionForm action={addChannel} className="panel form" reset>
      <label>Yeni kanalın adı<input name="name" /></label>
      <label>Yeni kanalın promptu<textarea name="prompt" /></label>
      <div><Submit>Kanal aç</Submit></div>
    </ActionForm></>);
}
