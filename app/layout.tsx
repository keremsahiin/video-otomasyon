import "./globals.css";
import type { Metadata } from "next";
import { setting, videos } from "@/src/core/db";
import { Live, NavLink, Toasts } from "./client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Video Otomasyon" };

export default function Layout({ children }: { children: React.ReactNode }) {
  const waiting = videos("onay_bekliyor", 1000).length;
  const alive = Date.now() - new Date(setting("isci_nabiz") ?? 0).getTime() < 20_000;
  return (
    <html lang="tr">
      <body>
        <div className="shell">
          <nav>
            <div className="brand">Video Otomasyon</div>
            <NavLink href="/">Ana sayfa</NavLink>
            <NavLink href="/onay">Onay kuyruğu {waiting ? <span className="count">{waiting}</span> : null}</NavLink>
            <NavLink href="/videolar">Videolar</NavLink>
            <NavLink href="/takvim">Takvim</NavLink>
            <NavLink href="/paylasimlar">Paylaşımlar</NavLink>
            <NavLink href="/yorumlar">Yorumlar</NavLink>
            <NavLink href="/kanal">Kanal ayarları</NavLink>
            <NavLink href="/baglantilar">Bağlantılar</NavLink>
            <NavLink href="/sistem">Sistem</NavLink>
            <div className="worker">{alive ? "Otomasyon çalışıyor" : <span className="bad">Otomasyon kapalı</span>}</div>
          </nav>
          <main>{children}</main>
        </div>
        <Live />
        <Toasts />
      </body>
    </html>
  );
}
