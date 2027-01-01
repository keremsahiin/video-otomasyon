# 007 Agent ekibi: QA + verify + complete

Durum: tamamlandı

## QA
| Ekran | Öğe (buton, yazı, pencere, hata mesajı) | Beklenen | Sonuç |
|---|---|---|---|
| Kanal ayarları | "Tam ekip çalışsın" kutusu | Açık başlar; kapatılıp kaydedilince kalıcıdır, yeniden açılır | Geçti (`ekip` 4) |
| Kanal ayarları | Ekip ve yerel ses açıklamaları | Okunur, taşmaz | Geçti (ekran görüntüsü) |
| Ana sayfa | Üretim adımı | "Ekip toplantısı", sonra "2. taslak: ..." ve 8 adımlı çizgi; kısa yolda 6 adım | Geçti: "Ekip toplantısı" 2/8, "Kağıt üstü inceleme" 4/8; kısa yolda 6 adım (veri kopyasında gözle), "2. taslak" yazısı `ekip` 1 |
| Onay | "Ekip çalışması (N taslak, N yorum)" | Kapalı başlar; plan, görev dağılımı ve taslaklar açılır | Geçti (`ekip` 2 ve iki gerçek video) |
| Onay | Taslak satırı | Puan, eksik ve yorum sayısı; "Size gelen hâli" yalnız seçilen taslakta | Geçti (`ekip` 2 ve iki gerçek video) |
| Onay | Yorum satırı | Kimden kime, sahne, yapıldı veya yapılmadı | Geçti (`ekip` 2) |
| Onay | "Değiştir ve yeniden üret" | İstek yalnız sahibine gider; renk isteği kimseye gitmez | Geçti (`ekip` 3, 3b) |
| Onay | Ekipsiz üretilen video | "Ekip çalışması" bölümü görünmez | Geçti (`ekip` 4) |
| Video sayfası | Claude hakkı dolunca | "Claude kullanım sınırı" nedeni ve "Şimdi dene" düğmesi; kaldığı yerden sürer | Geçti (`ekip-tur` 3; düğme gözle) |
| Hepsi | Açık ve koyu tema, 1280 ve 390 piksel | Taşma, etiketsiz alan, soluk yazı yok | Geçti (`ekip` 2, iki gerçek video) |

## Verify
Kod `73233a3` kaydında dondurulduktan sonra koşuldu (1 Ocak 2027).

| Komut | Sonuç |
|---|---|
| `pnpm tipler` | Hatasız |
| `pnpm test` | 81/81 |
| `pnpm e2e` | 76/76, atlanan yok |

## Yapılmayan testler
- Ses dinlenmedi; perde, canlılık ve yazıya geri çevirme ölçümüyle denetlendi.
- Günde 8-10 videonun üyelik sınırına sığıp sığmadığı denenmedi. İki gerçek denemede video başına 48-51 Claude çağrısı yapıldı (planda 35-40 yazıyordu).
- ElevenLabs sesiyle ekip denenmedi.

## Complete
v1.4.0, 1 Ocak 2027. Backloga kalan: tarih çizgisinin iki yanındaki yerlerin haritada iki uca düşmesi.
