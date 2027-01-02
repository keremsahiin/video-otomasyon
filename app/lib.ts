import { nameOf } from "@/src/core/people";
import type { Agent, Platform, Run, Step, Theme, Video, VideoStatus } from "@/src/core/types";
export const PLATFORM: Record<Platform, string> = { youtube: "YouTube", instagram: "Instagram", x: "X", tiktok: "TikTok" };
export const STATUS: Record<VideoStatus, string> = { sirada: "Sırada", uretiliyor: "Üretiliyor", plan_bekliyor: "Plan onayı bekliyor", durduruldu: "Durduruldu", onay_bekliyor: "Onay bekliyor", onaylandi: "Planlandı", yayinda: "Yayında", reddedildi: "Reddedildi", hata: "Hata" };
export const STEP: Record<Step, string> = { fikir: "Konu seçiliyor", toplanti: "Ekip toplantısı", senaryo: "Araştırma ve senaryo", inceleme: "Kağıt üstü inceleme", ses: "Seslendirme ve görseller", gorseller: "Görsellerin yerleşmesi", kurgu: "Kurgu", kontrol: "Kontrol ve son izleme" };
export const ROLE: Record<Agent, string> = { fotograf: "Fotoğrafçı", video: "Videocu", metin: "Metin yazarı", ses: "Seslendirme yönetmeni", kurgu: "Kurgucu", denetci1: "1. denetçi", denetci2: "2. denetçi", izleyici: "İzleyici", planci: "Planlayan", dogruluk: "Doğruluk editörü", gorsel: "Görsel editörü", denetci: "Denetçi", cizer: "Çizer (Codex)", olcum: "Ölçüm", siz: "Siz" };
/** Sohbette ve yorumlarda görünen ad; adı olmayanın görevi yazılır. */
export const WHO = Object.fromEntries((Object.keys(ROLE) as Agent[]).map((a) => [a, nameOf(a) ?? ROLE[a]])) as Record<Agent, string>;
/** Adı ve görevi; adı olmayan agent görevinin adıyla anılır. */
export const fullName = (a: Agent) => (WHO[a] === ROLE[a] ? ROLE[a] : `${WHO[a]}, ${ROLE[a].toLocaleLowerCase("tr")}`);
/** Ekip kartında agent'ın işi. */
export const JOB: Record<Agent, string> = {
  fotograf: "Telifsiz fotoğraf bulur", video: "Telifsiz video bulur", metin: "Araştırır ve metni yazar", ses: "Sesi ve okunuşu yönetir", kurgu: "Geçiş, tempo ve müziği seçer", denetci1: "Şartlardan başlayarak denetler", denetci2: "Karelerden başlayarak denetler", izleyici: "Kaydırıp geçecek biri gibi izler",
  planci: "İsteği okur, işi dağıtır", dogruluk: "Sayıları ve iddiaları denetler", gorsel: "Fotoğraf ve video seçer", denetci: "Bitmiş videoyu izler", cizer: "Sahne görsellerini çizer", olcum: "Süreyi ve sesi ölçer", siz: "",
};
export const RUN: Record<Run["status"], string> = { sirada: "Sırada", calisiyor: "Çalışıyor", bitti: "Bitti", hata: "Hata", durduruldu: "Kesildi", kesildi: "Yarıda kaldı" };
/** İşin süresi: 1 dk 12 sn. */
export const span = (r: Pick<Run, "at" | "started_at" | "ended_at">) => length((new Date(r.ended_at!).getTime() - new Date(r.started_at ?? r.at).getTime()) / 1000);
export const length = (sec: number) => { const s = Math.max(0, Math.round(sec)); return s < 60 ? `${s} sn` : `${Math.floor(s / 60)} dk ${s % 60} sn`; };
export const THEME_TEXT: Record<Theme, [string, string]> = { enerjik: ["Enerjik", "Canlı renk, iri yazı"], arsiv: ["Arşiv", "Kâğıt dokusu, eski baskı"], sade: ["Sade", "Açık ve ferah"] };
export const POST_STATUS = { bekliyor: "Planlandı", gonderiliyor: "Gönderiliyor", yayinda: "Yayında", elle: "Elle paylaşılacak", hata: "Hata" } as const;
export const when = (s: string | null) => (s ? new Date(s).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "");
export const n = (x: number) => x.toLocaleString("tr-TR");
export const label = (v: Video) => v.title || v.topic || "Konu seçilecek";
