# 009 Eş zamanlı ekip: QA + verify + complete

Durum: sürüyor

## QA
| Ekran | Öğe (buton, yazı, pencere, hata mesajı) | Beklenen | Sonuç |
|---|---|---|---|
| Ekip | Boş durum yazıları | "Sırada iş varsa iki video birlikte üretilir", "Henüz ders yok" | Geçti (`qa-ekip` 4) |
| Ekip | İki videonun kartları | Yan yana iki bölüm, her kartta agent'ın adı ve görevi; biri durdurulunca öteki sürer | Geçti (`birlikte` 2) |
| Ekip | "Sırasını bekliyor" | Claude, seslendirme, kurgu ve çizim sırasındaki iş kartta görünür | Geçti (`birlikte` 2, `qa-ekip` 1) |
| Ekip | "Sohbetin tamamı" | Videonun sohbetine gider; söz yokken görünmez | Geçti (`qa-ekip` 4) |
| Ekip | "Deneyimler", "Sil", "Evet, sil" | Ders, sahibi ve videosu yazar; silinen ders unutulur; önceden silinmişse söyler | Geçti (`sohbet` 6, `qa-ekip` 4) |
| Ekip | "Son işler" | Agent'ın adı, görevi, işi ve videosu | Geçti (`qa-ekip` 1, gerçek veriyle telefon ve masaüstü görüntüsü) |
| Videonun ekip sayfası | Sohbetin boş yazıları | Toplantı öncesi ve eski video için ayrı yazı | Geçti (`qa-ekip` 4) |
| Videonun ekip sayfası | Söz türleri | soruyor, katılmıyor, karar, ders çıkardı; taslak ayırıcıları; neye yanıt verildiği | Geçti (`qa-ekip` 4) |
| Videonun ekip sayfası | "Ekibe yazın", "Kime", "Gönder" | İlgili kişi cevap verir; boş söz, kapalı ekip, bilinmeyen agent ve silinmiş video nedeniyle reddedilir | Geçti (`sohbet` 2, `qa-ekip` 4) |
| Videonun ekip sayfası | Cevap durumu | "Ekip cevap yazıyor", "Cevap gecikiyor", "Cevap alınamadı" | Geçti (`sohbet` 2, 5) |
| Videonun ekip sayfası | "Uygula ve yeniden üret", "Uygula", "Uygulandı" | Basılmadan üretim başlamaz; ikinci kez, geçersiz veya bitmiş videoda nedeni yazar | Geçti (`sohbet` 4, `qa-ekip` 4) |
| Videonun ekip sayfası | "Bunu işe ekleyemedim" | Değişiklik işe eklenemezse nedeni sohbete yazılır | `sohbet` 6 |
| Videonun ekip sayfası | Biten video | Ekip konuşur, iş almaz; düğme çıkmaz | Geçti (`sohbet` 7) |
| Onay | "Ekip çalışması" | Yorumlarda adlar; itirazın sonucu ve son söz yorumun yanında | Geçti (`sohbet` 3, `qa-ekip` 5) |
| Hepsi | Açık ve koyu tema, 1280 ve 390 piksel | Taşma, etiketsiz alan, soluk yazı yok | Geçti (`birlikte` 2, `sohbet` 2, 4, 6, `qa-ekip` 3) |

## Verify
E2e ve QA testlerinin son koşusu.
## Complete
Tamamlanma tarihi ve backloga kalanlar.
