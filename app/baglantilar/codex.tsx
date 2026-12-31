import { codexLimit, codexStatus } from "@/src/providers/codex";
import { saveCodexLimit, tryCodex } from "../actions";
import { ActionForm, Submit } from "../client";

const when = (d: string) => new Date(d).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Codex'in durumu ve kalan hakkı. Yanıt 1-2 saniye sürebildiği için sayfanın geri kalanını bekletmez. */
export async function CodexPanel() {
  const s = await codexStatus();
  return (<>
    <div className="row" style={{ justifyContent: "space-between" }}>
      <div><b>Codex</b> {s.signedIn ? <span className="ok small">bağlı{s.plan ? `, ChatGPT ${s.plan[0].toUpperCase()}${s.plan.slice(1)}` : ""}</span> : <span className="soft small">bağlı değil</span>}</div>
      <div className="row">
        {s.signedIn ? null : <a className="btn main" href="/api/codex" target="_blank" rel="noreferrer">{"Codex'e gir"}</a>}
        <ActionForm action={tryCodex}><Submit>{"Codex'i dene"}</Submit></ActionForm>
      </div>
    </div>
    {s.signedIn ? <>
      {s.plan === "free" ? <p className="bad small" role="alert">Ücretsiz ChatGPT planında Codex görsel çizmiyor.</p> : null}
      <div className="cols">{s.usage.map((u) => (
        <div key={u.name} className="usage small"><b>{u.name}: %{u.used} kullanıldı</b><progress max={100} value={u.used} aria-label={u.name} />{u.resets ? <span className="soft">{when(u.resets)} yenilenir</span> : null}</div>
      ))}</div>
    </> : <p className="small soft">{s.error ?? "Giriş yeni sekmede açılır. ChatGPT hesabınızla onaylayın, sonra bu sayfaya dönün."}</p>}
    <ActionForm action={saveCodexLimit} className="row">
      <label style={{ flex: "0 1 260px" }}>Koruma sınırı (%)<input name="limit" inputMode="numeric" defaultValue={codexLimit()} /></label>
      <span style={{ alignSelf: "flex-end" }}><Submit>Kaydet</Submit></span>
    </ActionForm>
    <p className="small soft">Hakkın bu kadarı dolunca videolar Codex görseli istemez; kalan hak kendi Codex işlerinize kalır. Bu bilgisayardaki Codex girişi kullanılır.</p>
  </>);
}
