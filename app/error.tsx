"use client";
import { useRouter } from "next/navigation";
import { startTransition } from "react";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  // `reset` tek başına eski yanıtı yeniden çizer; önce sunucudan güncel sayfa istenir.
  const again = () => startTransition(() => { router.refresh(); reset(); });
  return <><h1>Bu sayfa açılamadı</h1><p className="soft">Bir hata oluştu, videolarınız ve ayarlarınız duruyor. Yeniden deneyin; düzelmezse otomasyonu kapatıp açın.</p><button className="main" onClick={again}>Yeniden dene</button></>;
}
