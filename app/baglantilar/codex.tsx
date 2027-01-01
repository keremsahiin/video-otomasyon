import { codexLimit, codexPending, codexStatus } from "@/src/providers/codex";
import { saveCodexLimit, startCodex, tryCodex } from "../actions";
import { ActionForm, Copy, Submit } from "../client";

const when = (d: string) => new Date(d).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Codex'in durumu ve kalan hakkı. Yanıt 1-2 saniye sürebildiği için sayfanın geri kalanını bekletmez. */
export async function CodexPanel() {
  const s = await codexStatus(), code = s.signedIn ? null : codexPending();
  return (<>
    <div className="row" style={{ justifyContent: "space-between" }}>
      <div><b>Codex</b> {s.signedIn ? <span className="ok small">bağlı{s.plan ? `, ChatGPT ${s.plan[0].toUpperCase()}${s.plan.slice(1)}` : ""}</span> : <span className="soft small">bağlı değil</span>}</div>
      <div className="row">
        {s.signedIn ? null : <ActionForm action={startCodex}><Submit className={code ? "" : "main"}>{code ? "Yeni kod al" : "Codex'e gir"}</Submit></ActionForm>}
        <ActionForm action={tryCodex}><Submit>{"Codex'i dene"}</Submit></ActionForm>
      </div>
    </div>
    {s.signedIn ? <>
      {s.plan === "free" ? <p className="bad small" role="alert">Ücretsiz ChatGPT planında Codex görsel çizmiyor.</p> : null}
      <div className="cols">{s.usage.map((u) => (
        <div key={u.name} className="usage small"><b>{u.name}: %{u.used} kullanıldı</b><progress max={100} value={u.used} aria-label={u.name} />{u.resets ? <span className="soft">{when(u.resets)} yenilenir</span> : null}</div>
      ))}</div>
    </> : code ? <div className="stack">
      <p style={{ margin: 0 }}>Bu kodu kopyalayın, giriş sayfasını açıp ChatGPT hesabınızla girin ve kodu yazın. Onaylayınca bu sayfa kendiliğinden yenilenir.</p>
      <div className="row"><span className="code">{code.code}</span><Copy text={code.code}>Kodu kopyala</Copy><a className="btn main" href={code.url} target="_blank" rel="noreferrer">Giriş sayfasını aç</a></div>
      {code.error ? <p className="bad" role="alert">{code.error}</p> : <p className="small soft">Kod 15 dakika geçerlidir.</p>}
    </div> : <p className="small soft">{s.error ?? "Size bir kod verilir; ChatGPT hesabınızla açılan sayfaya bu kodu yazarsınız."}</p>}
    <ActionForm action={saveCodexLimit} className="row">
      <label style={{ flex: "0 1 260px" }}>Koruma sınırı (%)<input name="limit" inputMode="numeric" defaultValue={codexLimit()} /></label>
      <span style={{ alignSelf: "flex-end" }}><Submit>Kaydet</Submit></span>
    </ActionForm>
    <p className="small soft">Hakkın bu kadarı dolunca videolar Codex görseli istemez; kalan hak kendi Codex işlerinize kalır. Bu bilgisayardaki Codex girişi kullanılır.</p>
  </>);
}
