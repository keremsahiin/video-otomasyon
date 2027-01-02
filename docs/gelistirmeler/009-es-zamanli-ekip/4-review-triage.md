# 009 Eş zamanlı ekip: Review + triage

Durum: sürüyor

## Tur 1

### Bulgular

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 1 | Orta | Metni başka bir servis yazarken, hazırlıkta bilgi toplandıysa değişiklik isteği yeni araştırma başlatmıyordu; servis webe çıkamadığı için istenen yeni bilgi bulunamazdı | `script.ts` | Düzelt | Değişiklikte araştırma yeniden yapılır |
| 2 | Orta | Sohbete yazılan 2000 karakterden uzun söz sessizce kesiliyordu | `trace.ts` | Düzelt | Kullanıcının sözü olduğu gibi saklanır, yalnız agent sözleri kısaltılır |
| 3 | Orta | Telefonda "Son işler" listesinde video adı harf harf alt alta düşüyordu, satırlar çok uzuyordu | `crew.tsx` | Düzelt | Video adı işin altında durur |
| 4 | Düşük | Geçmiş, son işler ve notlar listesinde agent'ın adı yazmıyordu (plan maddesi 11) | `crew.tsx`, `lib.ts` | Düzelt | Ad ve görev birlikte yazar |

### Gerçek deneme
Ayrı Docker projesinde, gerçek verinin kopyasıyla, gerçek Claude, Codex ve Pixabay ile iki video birlikte üretildi (ahtapotun kalpleri, Venüs'te bir gün). Sosyal medya anahtarı yoktu, hiçbir şey paylaşılmadı. Deneme boyunca Mac'te iki geliştirme oturumunun testleri de koşuyordu (yük 20-65); seslendirme ve kurgu süreleri bu yüzden 008 ile karşılaştırılamaz.

| Ölçü | 008 (tek video) | 009 (iki video birlikte) |
|---|---|---|
| Süre | 14,2 dk | 22,6 dk ve 20,2 dk; ikisi birden 22,6 dk |
| Claude çağrısı | 48 | 59 ve 61 |
| Metni yazma | 209 sn (canlı sistem, 7 numara) | 32 ve 34 sn |
| Sırada bekleme (seslendirme ve kurgu) | yok | 462 ve 384 sn |
| En yüksek bellek | 3,6 GB | 4,6 GB (Docker'a ayrılan 7,75 GB) |
| Video süresi | 20,0 sn | 20,0 ve 20,0 sn |
| Karşılanmayan şart | | 0; biri "Emin olunamadı" |

- Veri taşıma: 6 video eksiksiz geldi, hiçbirinden ders çıkarılmaya çalışılmadı.
- Hata veren veya kesilen iş olmadı.
- Toplantıda 24 itiraz ve 8 yanıt çıktı, planı değiştirdi: ahtapot videosunun açılışı ve sahne sayısı, Venüs videosunda "gün" tanımı ve atmosfer sahnesinin görüntüsü.
- Kullanıcı gibi sohbete yazıldı: soruya iki kişi gerekçeli cevap verdi, değişiklik isteği seslendirme yönetmeninin işine eklendi.
- İş ortasında kimse arkadaşına soru sormadı, yorumlara itiraz çıkmadı. İki yol da yalnız taklit Claude ile denendi.
