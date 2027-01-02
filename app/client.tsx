"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import type { Result } from "./act";
import { length } from "./lib";

/** `also`: aynı başlığın altında sayılan başka adresler (konunun serileri). */
export function NavLink({ href, also = [], children }: { href: string; also?: string[]; children: React.ReactNode }) {
  const p = usePathname();
  const on = p === href || (href !== "/" && p.startsWith(`${href}/`)) || also.includes(p);
  return <Link href={href} aria-current={on ? "page" : undefined}>{children}</Link>;
}
/** Üretim ve paylaşım durumu sayfa yenilenmeden güncellenir. Panel kapalıyken yenileme denenirse tarayıcı
 *  hata sayfasına geçer ve yazılanlar silinir; bu yüzden önce panelin açık olduğuna bakılır. */
export function Live() {
  const r = useRouter();
  const [off, setOff] = useState(false);
  useEffect(() => {
    const t = setInterval(async () => {
      if (document.hidden) return;
      const up = await fetch("/icon.svg", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(3000) }).then((x) => x.ok, () => false);
      setOff(!up);
      if (up) r.refresh();
    }, 5000);
    return () => clearInterval(t);
  }, [r]);
  return off ? <div role="alert" className="offline">Panel kapalı. Docker'da video-otomasyon grubunu başlatın veya Baslat.command dosyasını açın; bu sayfa kendiliğinden devam eder.</div> : null;
}

/** Dar ekranda menü kapalı başlar, sayfa değişince kapanır. */
export function Menu({ children }: { children: React.ReactNode }) {
  const p = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [p]);
  return <><button type="button" className="burger" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? "Kapat" : "Menü"}</button><div id="menu" className={open ? "menu open" : "menu"}>{children}</div></>;
}
/** Seçim değişince süzgeç kendiliğinden uygulanır. */
export const AutoSelect = (props: React.ComponentProps<"select">) => <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;

/** Süren işin kaç saniyedir sürdüğü. Sunucuyla tarayıcının saati ayrı okunur; ilk çizimde boş bırakılır. */
export function Since({ at }: { at: string }) {
  const [t, setT] = useState<number | null>(null);
  useEffect(() => { const go = () => setT(Date.now()); go(); const i = setInterval(go, 1000); return () => clearInterval(i); }, []);
  return <span>{t ? length((t - new Date(at).getTime()) / 1000) : ""}</span>;
}
/** Agent'a giden ve ondan gelen tam metin; uzun olduğu için yalnız açılınca istenir. */
export function FullText({ run, done }: { run: number; done: boolean }) {
  const [d, setD] = useState<{ system?: string; prompt?: string; output?: string; steps?: string[] } | "yok" | null>(null);
  const load = () => void fetch(`/api/is/${run}`).then(async (r) => setD(r.ok ? await r.json() : "yok"), () => setD("yok"));
  const part = (title: string, text?: string) => (text ? <><b>{title}</b><pre className="raw" tabIndex={0}>{text}</pre></> : null);
  return <details className="ask" onToggle={(e) => { if (e.currentTarget.open && (d === null || !done)) load(); }}><summary>Tam metni göster</summary>
    {d === null ? <p className="soft">Yükleniyor…</p> : d === "yok" ? <p className="soft">Tam metin saklanmamış. Eski dosyalar 30 gün sonra silinir.</p>
      : <div style={{ marginTop: 8 }}>{part("Baktığı yerler", d.steps?.join("\n"))}{part("Görevi", d.system)}{part("Ona verilen", d.prompt)}{part("Yanıtı", d.output)}</div>}</details>;
}

/** Yeni söz gelince en alta iner; kullanıcı yukarıyı okuyorsa yerinde kalır. */
export function Tail({ count, children }: { count: number; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), low = useRef(true);
  useEffect(() => { const b = box.current; if (b && low.current) b.scrollTop = b.scrollHeight; }, [count]);
  return <div ref={box} className="tail" tabIndex={0} role="log" aria-label="Konuşma" onScroll={(e) => { const b = e.currentTarget; low.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60; }}>{children}</div>;
}

const TOAST = "panel-mesaji";
/** Onaylanan video listeden kalkınca formu da kalkar; mesaj bu yüzden sayfanın kendisinde durur. */
export function Toasts() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const show = (e: Event) => { setMsg((e as CustomEvent<string>).detail); clearTimeout(t); t = setTimeout(() => setMsg(null), 6000); };
    window.addEventListener(TOAST, show);
    return () => { window.removeEventListener(TOAST, show); clearTimeout(t); };
  }, []);
  return <div role="status" className="toast" hidden={!msg}>{msg}</div>;
}

const Pending = createContext(false);
/** Hata olursa yazılanlar silinmez ve neden formun altında kalır. */
export function ActionForm({ action, children, reset, ...rest }: { action: (f: FormData) => Promise<Result>; reset?: boolean } & Omit<React.ComponentProps<"form">, "action" | "onSubmit" | "onReset">) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  return (
    <form ref={ref} {...rest} onSubmit={(e) => {
      e.preventDefault();
      if (pending) return;
      const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      start(async () => {
        const r = await action(data).catch((): Result => ({ error: "Panele ulaşılamadı. Otomasyonun açık olduğunu kontrol edin." }));
        if ("error" in r) { setError(r.error); return; }
        setError(null);
        if (reset) ref.current?.reset();
        window.dispatchEvent(new CustomEvent(TOAST, { detail: r.ok }));
        if (r.go) router.push(r.go);
      });
    }}>
      <Pending.Provider value={pending}>{children}</Pending.Provider>
      {error ? <p className="bad error" role="alert">{error}</p> : null}
    </form>
  );
}
/** `confirm` verilirse ilk tıklama yalnızca soruyu gösterir, ikinci tıklama işlemi yapar. */
export function Submit({ children, className, confirm, ...rest }: React.ComponentProps<"button"> & { confirm?: string }) {
  const pending = useContext(Pending);
  const [sure, setSure] = useState(false);
  const askedAt = useRef(0);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 5000); return () => clearTimeout(t); }, [sure]);
  if (confirm && !sure) return <button key="ask" type="button" className={className} disabled={pending} onClick={() => { askedAt.current = Date.now(); setSure(true); }}>{children}</button>;
  return <button key="go" type="submit" className={confirm ? "danger" : className} disabled={pending} {...rest}
    onClick={confirm ? (e) => { if (Date.now() - askedAt.current < 400) e.preventDefault(); } : undefined}>{pending ? "Bekleyin…" : confirm ?? children}</button>;
}
export function Copy({ text, children }: { text: string; children: React.ReactNode }) {
  const [state, setState] = useState<"ok" | "hata" | null>(null);
  return <button type="button" onClick={async () => {
    try { await navigator.clipboard.writeText(text); setState("ok"); } catch { setState("hata"); }
    setTimeout(() => setState(null), 2000);
  }}>{state === "ok" ? "Kopyalandı" : state === "hata" ? "Kopyalanamadı, metni seçip kopyalayın" : children}</button>;
}
