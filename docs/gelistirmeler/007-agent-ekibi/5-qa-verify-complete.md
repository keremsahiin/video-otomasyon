# 007 Agent ekibi: QA + verify + complete

Durum: sürüyor

## QA
| Ekran | Öğe (buton, yazı, pencere, hata mesajı) | Beklenen | Sonuç |
|---|---|---|---|
| Kanal ayarları | "Tam ekip çalışsın" kutusu | Açık başlar; kapatılıp kaydedilince kalıcıdır, yeniden açılır | |
| Kanal ayarları | Ekip ve yerel ses açıklamaları | Okunur, taşmaz | |
| Ana sayfa | Üretim adımı | "Ekip toplantısı", sonra "2. taslak: ..." ve 8 adımlı çizgi; kısa yolda 6 adım | |
| Onay | "Ekip çalışması (N taslak, N yorum)" | Kapalı başlar; plan, görev dağılımı ve taslaklar açılır | |
| Onay | Taslak satırı | Puan, eksik ve yorum sayısı; "Size gelen hâli" yalnız seçilen taslakta | |
| Onay | Yorum satırı | Kimden kime, sahne, yapıldı veya yapılmadı | |
| Onay | "Değiştir ve yeniden üret" | İstek yalnız sahibine gider; renk isteği kimseye gitmez | |
| Onay | Ekipsiz üretilen video | "Ekip çalışması" bölümü görünmez | |
| Video sayfası | Claude hakkı dolunca | "Claude kullanım sınırı" nedeni ve "Şimdi dene" düğmesi; kaldığı yerden sürer | |
| Hepsi | Açık ve koyu tema, 1280 ve 390 piksel | Taşma, etiketsiz alan, soluk yazı yok | |

## Verify
E2e ve QA testlerinin son koşusu.

## Complete
Tamamlanma tarihi ve backloga kalanlar.
