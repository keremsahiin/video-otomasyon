import { setting } from "@/src/core/db";
import { autostartOn, helperAlive } from "@/src/core/mac";
import { backups } from "@/src/core/maintenance";
import { backupNow, saveModels, saveSystem } from "../actions";
import { ActionForm, Submit } from "../client";

const Toggle = ({ field, on, title, text }: { field: string; on: boolean; title: string; text: string }) => (
  <ActionForm action={saveSystem} className="post row" style={{ justifyContent: "space-between" }}>
    <input type="hidden" name="field" value={field} /><input type="hidden" name="value" value={on ? "0" : "1"} />
    <div style={{ flex: "1 1 300px" }}><b>{title}</b><div className="soft">{text}</div></div>
    <Submit className={on ? "main" : ""} role="switch" aria-checked={on} aria-label={title}>{on ? "Açık" : "Kapalı"}</Submit>
  </ActionForm>
);
export default function Page() {
  const last = backups().at(-1)?.slice(10, 20);
  const helper = helperAlive();
  return (<><h1>Sistem</h1>
    <p className={helper ? "soft" : "bad"}>{helper ? "Mac yardımcısı çalışıyor." : "Mac yardımcısı çalışmıyor: bildirim gelmez, Mac uyuyunca üretim durur. Baslat.command dosyasını açınca kurulur."}</p>
    <div className="panel">
      <Toggle field="bildirim" on={setting("bildirim") !== "0"} title="Mac bildirimleri" text="Video onayını beklerken, üretim veya paylaşım başarısız olunca haber verir." />
      <Toggle field="uyanik" on={setting("uyanik") !== "0"} title="Üretim sürerken Mac'i uyanık tut" text="Video üretilirken, sırada video varken veya yarım saat içinde paylaşım varken Mac boşta kalınca uyumaz. Kapağı kapatırsanız yine uyur." />
      <Toggle field="baslangic" on={autostartOn()} title="Mac açılınca başla" text="Oturum açıldığında Docker kendiliğinden açılır ve otomasyon kaldığı yerden sürer." />
      <Toggle field="temizlik" on={setting("temizlik") !== "0"} title="Eski ara dosyaları sil" text="Yayınlanan veya reddedilen videoların ara sesi ve görselleri 30 gün sonra silinir. Biten videolar durur." />
    </div>
    <h2>Yedek</h2>
    <div className="panel"><p>Veritabanının her gün bir yedeği alınır, son 14 gün data/yedek klasöründe saklanır. Videolar ve anahtarlar yedeğe girmez.</p>
      <ActionForm action={backupNow} className="row"><Submit>Şimdi yedekle</Submit><span className="soft">{last ? `Son yedek: ${new Date(`${last}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}` : "Henüz yedek alınmadı"}</span></ActionForm></div>
    <h2>Varsayılan modeller</h2>
    <ActionForm action={saveModels} className="panel form">
      <div className="cols"><label>Claude modeli<input name="claude_model" defaultValue={setting("claude_model") ?? ""} placeholder="claude-opus-5-6" /></label>
        <label>OpenAI görsel modeli<input name="openai_image_model" defaultValue={setting("openai_image_model") ?? ""} placeholder="gpt-image-2.6-flare" /></label></div>
      <p className="soft small" style={{ margin: 0 }}>Boş bırakılan alan, içinde yazan varsayılanı kullanır.</p>
      <div><Submit>Modelleri kaydet</Submit></div>
    </ActionForm></>);
}
