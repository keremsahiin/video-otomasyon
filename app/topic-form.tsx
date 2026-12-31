import type { Channel, Topic } from "@/src/core/types";
import { THEME_TEXT } from "./lib";

/** Üç tasarımın küçük örneği; seçim kelimeyle değil görerek yapılır. */
export const ThemePicker = ({ value }: { value: string }) => (
  <fieldset><legend>Tasarım</legend><div className="themes">
    {(["enerjik", "arsiv", "sade"] as const).map((t) => (
      <label key={t} className={`theme ${t}`}><input type="radio" name="theme" value={t} defaultChecked={value === t} /><span className="swatch" aria-hidden><b>Aa</b><i /></span><span><b>{THEME_TEXT[t][0]}</b><small>{THEME_TEXT[t][1]}</small></span></label>
    ))}
  </div></fieldset>
);
export const VOICES = [1, 2, 3, 4, 5].flatMap((i) => [[`M${i}`, `Erkek ${i}`]]).concat([1, 2, 3, 4, 5].map((i) => [`F${i}`, `Kadın ${i}`]));

export function TopicFields({ t, c }: { t: Topic; c: Channel }) {
  return (<>
    <label>Konu adı<input name="name" defaultValue={t.name} maxLength={40} /></label>
    <label>Konu promptu<textarea name="prompt" defaultValue={t.prompt} style={{ minHeight: 130 }} placeholder="Neleri anlatsın, nasıl anlatsın, nelerden kaçınsın" /></label>
    <p className="hint">Kanalın genel promptuna eklenir; çelişirse bu geçerli olur.</p>
    <ThemePicker value={t.theme} />
    <div className="cols">
      <fieldset><legend>Vurgu rengi</legend><div className="row"><input name="accent" type="color" aria-label="Konunun vurgu rengi" defaultValue={t.accent ?? c.accent} /><label className="check"><input type="checkbox" name="own_accent" value="1" defaultChecked={Boolean(t.accent)} />Bu renk kullanılsın</label></div></fieldset>
      <label>Ses<select name="voice_name" defaultValue={t.voice_name ?? ""}><option value="">Kanalın sesi</option>{VOICES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label>En kısa süre (sn)<input name="min_seconds" inputMode="numeric" defaultValue={t.min_seconds ?? ""} placeholder={String(c.min_seconds)} /></label>
      <label>En uzun süre (sn)<input name="max_seconds" inputMode="numeric" defaultValue={t.max_seconds ?? ""} placeholder={String(c.max_seconds)} /></label>
    </div>
    <p className="hint">Süreleri boş bırakırsanız kanalın süreleri kullanılır.{c.voice_provider === "elevenlabs" ? " Ses seçimi yalnız yerel seslendirmede geçerlidir." : ""}</p>
    <label className="check"><input type="checkbox" name="daily" value="1" defaultChecked={t.daily} />Günlük üretim bu konudan da video üretsin</label>
  </>);
}
