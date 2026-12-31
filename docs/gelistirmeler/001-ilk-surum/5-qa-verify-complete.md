# 001 İlk sürüm: QA + verify + complete

Durum: tamamlandı, 31 Aralık 2026

## QA

Testler: `tests/e2e/qa.e2e.ts`. Gerçek panel Chrome'da açılır, her düğmeye basılır, sonuç hem ekranda hem veritabanında kontrol edilir.

| Ekran | Denenenler | Sonuç |
|---|---|---|
| Tüm sayfalar | Menü, başlık, boş durum yazısı, "Otomasyon kapalı" yazısı, sayfa bulunamadı, beklenmeyen hata ekranı ve "Yeniden dene" | Geçti |
| Ana sayfa | Konu yazma, boş bırakma, 500 karakter sınırı, Enter ile gönderme, iki anahtar, "Tekrar dene", toplamlar, grafik ipucu ve tablo | Geçti |
| Onay kuyruğu | Video oynatma, metin kaydetme, başlık ve X metni hataları, uyarı notları, kaynaklar, onay, "şunu değiştir", reddetme (iki adım), çift tıklama, geri alma | Geçti |
| Video sayfası | Her durum, "Şimdi dene", "Tekrar dene", yeniden üretilen videonun tazelenmesi | Geçti |
| Takvim | Saat değiştirme ve hataları, iptal (iki adım), indirme, kopyalama ve kopyalama hatası, yanlış link hataları, belirsiz gönderi sorusu, "Otomatik paylaş" | Geçti |
| Paylaşımlar | Platform ve kanal seçimi, toplamlar, sayfalama, linkler | Geçti |
| Yorumlar | Yorum, gönderi ve video linki, HTML içeren yorum | Geçti |
| Kanal ayarları | Her alanın hata mesajı, tüm alanların kaydı, kanal açma ve silme, silinen kanalın anahtarları | Geçti |
| Bağlantılar | 13 anahtarın kaydı ve silinmesi, YouTube izninin tüm sonuçları, servis ekleme, deneme, silme ve hataları | Geçti |
| Sistem | Üç anahtar, yedek alma, model adı hatası | Geçti |
| Görünüm | Açık ve koyu tema, 1280 ve 390 piksel: taşma, etiketsiz alan, düşük kontrast | Geçti |
| Dayanıklılık | Başka sekmede işlenmiş kayıt, panelin kapanıp açılması, yabancı adresten erişim, dosya sızdırma denemeleri | Geçti |

## Verify

Kod dondurulduktan sonra resmi komutlarla koşuldu (31 Aralık 2026, 17:36-17:39). Koşu öncesi ve sonrası kod özeti aynı: `d519bc0826b7`.

| Komut | Sonuç |
|---|---|
| `pnpm tipler` | Hatasız |
| `pnpm test` | 27/27 |
| `pnpm e2e` | 28/28 (13 e2e, 15 QA) |

İlk verify denemesi (17:27) 1 hatayla kaldı; 4. aşamaya dönüldü (30, 31 ve 32. bulgular).

## Yapılmayan testler

- OpenAI görseli, Pexels, ElevenLabs, YouTube, Instagram, X: gerçek anahtar ve hesapla denenmedi (backlogda).
- Sesin kulağa nasıl geldiği: yalnızca kelimelerin doğru okunduğu ölçüldü, beğeni kullanıcıda.
- "Mac açılınca başla": ayar dosyası doğrulandı, gerçek bir oturum açılışıyla denenmedi.
- Mac bildirimi: komut hatasız çalıştı, ekranda göründüğü kullanıcıya bağlı (Sistem Ayarları'ndaki bildirim izni).
- Uzun süreli çalışma: günlerce kesintisiz üretim denenmedi.

## Complete

31 Aralık 2026'da tamamlandı. Sonraya kalanlar [BACKLOG.md](../../BACKLOG.md) içinde.
