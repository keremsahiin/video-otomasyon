/** Kullanıcının düzeltebileceği girdi hatası; panelde gösterilir, sunucu kaydına yazılmaz. */
export class UserError extends Error {}
/** Kota, oturum veya internet sorunu: video hatalı sayılmaz, daha sonra yeniden denenir. */
export class TemporaryError extends Error {}

/** Claude'dan gelen hata geçiciyse kullanıcıya gösterilecek açıklaması, değilse null. */
export function temporaryReason(detail: string): string | null {
  if (/rate.?limit|(usage|session|weekly|daily|hourly|opus|sonnet) limit|hit your .{0,30}limit|limit reached|overloaded|\b(429|529)\b|quota/i.test(detail)) return "Claude kullanım sınırı";
  if (/\b401\b|authenticat|unauthori[sz]ed|not logged in|\/login|oauth|invalid (api key|bearer|x-api-key)|token (has |is )?(expired|invalid)/i.test(detail)) return "Claude oturumu geçersiz, Bağlantılar sayfasından token girin";
  if (/ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|network error|connection error|unable to connect|socket hang up/i.test(detail)) return "Claude'a bağlanılamadı, internet bağlantısını kontrol edin";
  return null;
}
