import type { Platform, Step, Theme, Video, VideoStatus } from "@/src/core/types";
export const PLATFORM: Record<Platform, string> = { youtube: "YouTube", instagram: "Instagram", x: "X", tiktok: "TikTok" };
export const STATUS: Record<VideoStatus, string> = { sirada: "Sırada", uretiliyor: "Üretiliyor", onay_bekliyor: "Onay bekliyor", onaylandi: "Planlandı", yayinda: "Yayında", reddedildi: "Reddedildi", hata: "Hata" };
export const STEP: Record<Step, string> = { fikir: "Konu seçiliyor", senaryo: "Araştırma ve senaryo", ses: "Seslendirme", gorseller: "Görseller", kurgu: "Kurgu", kontrol: "Kontrol ve son izleme" };
export const THEME_TEXT: Record<Theme, [string, string]> = { enerjik: ["Enerjik", "Canlı renk, iri yazı"], arsiv: ["Arşiv", "Kâğıt dokusu, eski baskı"], sade: ["Sade", "Açık ve ferah"] };
export const POST_STATUS = { bekliyor: "Planlandı", gonderiliyor: "Gönderiliyor", yayinda: "Yayında", elle: "Elle paylaşılacak", hata: "Hata" } as const;
export const when = (s: string | null) => (s ? new Date(s).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "");
export const n = (x: number) => x.toLocaleString("tr-TR");
export const label = (v: Video) => v.title || v.topic || "Konu seçilecek";
