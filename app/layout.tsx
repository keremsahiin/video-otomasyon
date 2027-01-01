import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import pkg from "@/package.json";
import { allSeries, channels, setting, topicStats, topics, videos } from "@/src/core/db";
import { Live, Menu, NavLink, Toasts } from "./client";
import { Dot } from "./parts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Video Otomasyon" };

export default function Layout({ children }: { children: React.ReactNode }) {
  const stats = topicStats(), chs = channels(), list = topics(), series = Map.groupBy(allSeries(), (s) => s.topic_id);
  const plans = videos("plan_bekliyor").length;
  const waiting = [...stats.values()].reduce((n, s) => n + s.waiting, 0);
  const alive = Date.now() - new Date(setting("isci_nabiz") ?? 0).getTime() < 20_000;
  return (
    <html lang="tr">
      <body>
        <div className="shell">
          <nav className="side" aria-label="Ana menü">
            <Link className="brand" href="/">Video Otomasyon</Link>
            <Menu>
              <section><h2>Üretim</h2>
                <NavLink href="/">Ana sayfa</NavLink>
                <NavLink href="/onay">Onay {waiting ? <span className="count">{waiting}</span> : null}</NavLink>
                <NavLink href="/ekip">Ekip {plans ? <span className="count">{plans}</span> : null}</NavLink>
                <NavLink href="/videolar">Tüm videolar</NavLink>
              </section>
              <section className="topics"><h2>Konular <Link href="/konu/yeni" aria-label="Yeni konu" title="Yeni konu">+</Link></h2>
                <div className="scroll">{chs.map((c) => (
                  <div key={c.id}>{chs.length > 1 ? <h3>{c.name}</h3> : null}
                    {list.filter((t) => t.channel_id === c.id).map((t) => (
                      <NavLink key={t.id} href={`/konu/${t.id}`} also={series.get(t.id)?.map((s) => `/seri/${s.id}`)}><span className="name"><Dot t={t} />{t.name}</span>{stats.get(t.id)?.waiting ? <span className="count">{stats.get(t.id)!.waiting}</span> : null}</NavLink>
                    ))}</div>
                ))}</div>
              </section>
              <section><h2>Yayın</h2>
                <NavLink href="/takvim">Takvim</NavLink>
                <NavLink href="/paylasimlar">Paylaşımlar</NavLink>
                <NavLink href="/yorumlar">Yorumlar</NavLink>
              </section>
              <section><h2>Ayarlar</h2>
                <NavLink href="/kanal">Kanal</NavLink>
                <NavLink href="/baglantilar">Bağlantılar</NavLink>
                <NavLink href="/sistem">Sistem</NavLink>
              </section>
              <div className="worker"><span className={alive ? "live" : "live bad"}>{alive ? "Otomasyon çalışıyor" : "Otomasyon kapalı"}</span><span>v{pkg.version}</span></div>
            </Menu>
          </nav>
          <main>{children}</main>
        </div>
        <Live />
        <Toasts />
      </body>
    </html>
  );
}
