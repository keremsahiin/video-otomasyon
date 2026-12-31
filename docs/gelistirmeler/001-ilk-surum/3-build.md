# 001 İlk sürüm: Build

Durum: bitti (31 Aralık 2026)

## Yapılanlar
| Bölüm | Sonuç | Yer |
|---|---|---|
| Üretim hattı | Çalışıyor; 1 gerçek video ve 1 değişiklik isteği tamamlandı | `src/pipeline`, `src/providers` |
| Video tasarımı | Çalışıyor | `remotion` |
| Yerel Türkçe ses | Çalışıyor | `python/ses.py` |
| Panel (7 ekran ve video sayfası) | Çalışıyor | `app` |
| Günlük plan ve işçi | Yazıldı, günlük üretim gerçek akışta denenmedi | `src/worker` |
| YouTube, Instagram, X paylaşımı | Yazıldı, yalnız taklit yanıtlarla test edildi | `src/publish` |
| Stok ve yapay zeka görseli | Yazıldı, gerçek anahtarla denenmedi | `src/providers/visuals.ts` |
| ElevenLabs | Yazıldı, kapalı, denenmedi | `src/providers/voice.ts` |

### Plan review sonrası eklenenler
| Madde | Sonuç | Yer |
|---|---|---|
| P1 Paylaşımlar ekranı | Bitti | `app/paylasimlar`, `src/publish/links.ts` |
| P2 Plan iptali ve saat değiştirme | Bitti | `src/publish/schedule.ts`, `app/posts.tsx` |
| P3 OpenAI uyumlu servis ekleme | Bitti | `src/providers/custom.ts`, `app/baglantilar` |
| P4 Yeni kanal ve kanal başına hesap | Bitti | `src/core/secrets.ts`, `src/publish/platforms.ts`, `app/kanal` |
| P5 Mac bildirimi | Bitti | `src/core/notify.ts` |
| P6 Mac açılınca başlama | Bitti | `src/core/maintenance.ts`, `src/cli/start.ts` |
| P7 Günlük yedek | Bitti | `src/core/maintenance.ts` |
| P8 Eski dosya temizliği | Bitti | `src/core/maintenance.ts` |

Build sonunda 22 birim ve akış testi geçti.

## Plandan sapmalar
- Seslendirme servisi olarak ElevenLabs planlanmıştı; kullanıcı kararıyla şimdilik yerel ses kullanılıyor.
- İlk kod süreç tanımlanmadan önce yazıldı; plan review sonradan yapıldı.
- Plana ek olarak panelde her işlem artık başarı veya hata mesajı gösteriyor, reddedilen video geri alınabiliyor.
