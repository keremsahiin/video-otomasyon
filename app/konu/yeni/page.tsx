import { channels } from "@/src/core/db";
import { addTopic } from "../../actions-topics";
import { ActionForm, Submit } from "../../client";
import { ThemePicker } from "../../topic-form";

export default async function Page({ searchParams }: { searchParams: Promise<{ kanal?: string }> }) {
  const all = channels(), wanted = (await searchParams).kanal, c = all.find((x) => String(x.id) === wanted) ?? all[0];
  return (<>
    <h1>Yeni konu</h1>
    <ActionForm action={addTopic} className="panel form narrow">
      {all.length > 1 ? <label>Kanal<select name="channel_id" defaultValue={c.id}>{all.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label> : <input type="hidden" name="channel_id" value={c.id} />}
      <label>Konu adı<input name="name" maxLength={40} placeholder="Örnek: Tarih" /></label>
      <label>Konu promptu<textarea name="prompt" style={{ minHeight: 130 }} placeholder="Örnek: Osmanlı ve dünya tarihinden az bilinen olaylar. Belgesel tadında, sakin bir anlatım. Gerçek tablolar, eski fotoğraflar ve haritalar kullan." /></label>
      <p className="hint">Boş bırakırsanız kanalın genel promptu kullanılır.</p>
      <ThemePicker value="enerjik" />
      <div><Submit className="main">Konuyu aç</Submit></div>
    </ActionForm>
  </>);
}
