# 008 Ekip takibi ve Docker: QA + verify + complete

Durum: tamamlandı

## QA
| Ekran | Öğe (buton, yazı, pencere, hata mesajı) | Beklenen | Sonuç |
|---|---|---|---|
| Ekip | Boş durum yazıları | "Şu an üretilen video yok, ekip boşta", "Henüz kayıtlı agent işi yok" | Geçti (`takip` 1, `qa`) |
| Ekip | Kartlar | Uğraştığı iş, web araması, geçen süre, sırada, boşta, son işi; yanan lamba | Geçti (`takip` 1, `qa-ekip` 1, gerçek video) |
| Ekip | "Sizi bekleyenler" | Durdurulan video "Sürdür", plan bekleyen "Planı oku" | Geçti (`takip` 3, `takip-plan` 1) |
| Ekip | "Son işler" | Hata, Yarıda kaldı, Kesildi, Çalışıyor, Sırada işaretleri; videoya bağlantı | Geçti (`qa-ekip` 1) |
| Ekip | "Kes ve yeniden yaptır" | İş kesilir, agent sözü bilerek baştan başlar; iş bitmişse nedeni yazar | Geçti (`takip` 1, `qa-ekip` 1) |
| Ekip | "Not yaz", sahne seçimi | Boş not hata verir; not sahibine gider; ekip kapalıysa reddedilir | Geçti (`takip` 2, `qa-ekip` 1, 3) |
| Ekip | "Durdur", "Sürdür" | Toplantı, metin, ses ve kurguda durur; eskimiş sayfada nedeni yazar | Geçti (`takip` 3, `takip-plan` 1 ve 3, `qa-ekip` 1, gerçek video) |
| Videonun ekip sayfası | "Notlarınız" | Sırada, İletildi, Uygulandı, Eksik kaldı (nedeniyle), Emin olunamadı | Geçti (`takip` 4, `qa-ekip` 3) |
| Videonun ekip sayfası | Geçmiş | Taslak ve değişiklik başlıkları; yalnız o videonun işleri; kayıtsız eski video yazısı | Geçti (`takip` 4, 5, `takip-plan` 2) |
| Videonun ekip sayfası | "Tam metni göster" | Baktığı yerler, görevi, ona verilen, yanıtı; silinmişse söyler | Geçti (`takip` 4, `qa-ekip` 3) |
| Videonun ekip sayfası | "Bu işi yeniden yaptır" | Hazır videoda yalnız o agent çalışır, eski geçmiş durur | Geçti (`takip` 5) |
| Videonun ekip sayfası | Plan formu, "Planı onayla", "Toplantıyı yinele" | Boş alan, eskimiş sayfa ve boş söz hataları; düzeltilen plan agent'lara gider | Geçti (`takip-plan` 1, `qa-ekip` 2, gerçek video) |
| Kanal ayarları | "Toplantıdan sonra planı bana sor" | Kapalı başlar, kaydedilir | Geçti (`takip-plan` 1) |
| Bağlantılar | "Codex'e gir", "Yeni kod al", "Giriş sayfasını aç" | Kod görünür, onaylanınca sayfa yenilenir, hatalar nedeniyle yazar | Geçti (`codex` 1, 2; gerçek hesapla giriş denenmedi) |
| Sistem | Yardımcı durumu, üç yeni anahtar | Çalışıyor veya çalışmıyor yazısı; ayar yardımcıya ulaşır | Geçti (`qa`, `docker` 5) |
| Hepsi | Açık ve koyu tema, 1280 ve 390 piksel | Taşma, etiketsiz alan, soluk yazı yok | Geçti (`takip`, `takip-plan`, `qa-ekip`) |
| Docker | İmaj içeriği, sağlık, yalnız bu bilgisayardan erişim, çökünce açılma, yedekten dönme | Plandaki gibi | Geçti (`docker` 1-6) |

## Verify
Ürün kodu `c1f5322` kaydında dondurulduktan sonra koşuldu (1 Ocak 2027).

| Komut | Sonuç |
|---|---|
| `pnpm tipler` | Hatasız |
| `pnpm test` | 94/94 |
| `pnpm e2e` | 91/91, atlanan yok. Tam koşuda 88/90: `ekip` 1 ve 2 kaldı (bulgu 7, testin sahte metni). Sahte metin düzeltilip onu kullanan dört dosya (`ekip`, `ekip-tur`, `takip`, `takip-plan`) yeniden koşuldu: 20/20 |
| `pnpm docker-testi` | 6/6, imaj 4,67 GB |

## Yapılmayan testler
- Codex'e kodla giriş gerçek hesapla denenmedi; bu bilgisayardaki giriş zaten geçerli ve konteynerde çalıştı.
- Oturum açılınca Docker'ın başlaması bilgisayar yeniden açılarak denenmedi.
- Üretimin Docker'daki toplam yavaşlaması aynı videoyla karşılaştırılmadı; kurgu ve ses tek tek ölçüldü (%19 ve %26).
- Günlerce kesintisiz çalışma denenmedi.

## Complete
v1.5.0, 1 Ocak 2027. Backloga kalan: kesmesiz sahne, kalıcı agent talimatı.

**Canlı geçiş (2 Ocak 2027, kullanıcı onayladı):** Yedek alındı, eski Terminal süreci kapatıldı, `Baslat.command` açıldı. 24 saniyede iki servis de sağlıklı çalıştı. 6 video, 4 seri ve 2 konu eksiksiz geldi, bütünlük denetimi temiz. Claude ve Codex konteynerden yanıt verdi, videolar açıldı, yardımcı çalışıyor, Terminal pencereleri kapandı.
