# 003 Sınırsız prompt: Review + triage

Durum: bitti (4. tur sıfır bulgu)

## Tur 1

| Test | Sonuç |
|---|---|
| Tip kontrolü, birim | Temiz, 46/46 |
| Yeni e2e (uzun istek) | 5/6, sonra 6/6 |
| E2e ve QA'nın tamamı | 52/54. Kalan 2'si gerçek üretimle aynı anda koşulduğu için süre aşımına düştü; tek başına 54/54 |
| Gerçek üretim: kullanıcının Futbol promptu | Metin birebir, 39 şartın 39'u alındı, 33 sn; 2 bulgu |

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 1 | Orta | Ekran yazısı denetimi kelimelere bakıyor, sıraya bakmıyordu: "YAKLAŞIK 6 MİLYAR KİŞİ" ekranda "6 MİLYAR KİŞİ YAKLAŞIK" oldu | `given.ts` | Ekrandaki okunuş sırasıyla karşılaştırılır | Giderildi, testi var |
| 2 | Orta | "Tam 30 saniye" isteğinde ses üst sınıra göre hızlanıyordu, video 33 sn çıktı | `produce.ts` | Dar istekte aralığın ortası hedeflenir | Giderildi |
| 3 | Yüksek | Yalnız bir iki söz verilen istek, videonun tamamı hazır yazılmış gibi okunabilirdi | `plan.ts` | Hazır metin yalnız bütün sahneler yazıldıysa geçerli; tek sözler şart olur | Giderildi, gerçek Claude ile denendi |
| 4 | Yüksek | Değişiklik isteğinde tek sahnenin yeni metni bütün videonun metni sayılabilirdi | `plan.ts`, `produce.ts` | İstek "yok, bir kısmı, tamamı" diye ayrılır | Giderildi, testi var |
| 5 | Düşük | Tarayıcı satır sonlarını değiştiriyordu, istek yazıldığı gibi saklanmıyordu | `act.ts` | Kayıttan önce düzeltilir | Giderildi, testi var |
| 6 | Orta | Son izleme, videoda olmayan ses efektini karşılanmış sayıyordu | `watch.ts` | Videodaki sesler ona bildirilir | Giderildi |

## Tur 2

| Test | Sonuç |
|---|---|
| Futbol promptu yeniden, düzeltilmiş kodla | Metin birebir ve doğru sırada, kusur yok, 33 sn |
| E2e ve QA'nın tamamı | 52/54, 2 bulgu |

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 7 | Orta | Hazır metin en hızlı okunuşta bile istenen süreye sığmayınca onay ekranı susuyordu | `quality.ts` | Süre ve ne yapılacağı yazılır | Giderildi, testi var |
| 8 | Düşük | Yedi test takımı aynı anda koşunca bilgisayar zorlanıyor, iki üretim bekleyen test süreye takılıyordu | `package.json`, `denetim.e2e.ts` | Aynı anda en çok 4 takım; o teste 200 sn | Giderildi |

Futbol videosunda karşılanmayan 12 şart onay ekranında görünüyor: neon yeşil palet, 3D grafik, müzik, ses efektleri, FIFA kaynak yazısı ve sahne zamanları. Bunlar bu sürümün kapsamı dışında, backlogda.

## Tur 3

| Test | Sonuç |
|---|---|
| Ekranlara gözle bakma, 39 şartlı gerçek videoyla | 1 bulgu |

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 9 | Orta | 39 şart alt alta dizilince onay düğmesi sayfanın çok altında kalıyordu | `parts.tsx`, `review.tsx` | Karşılanmayanlar açık durur, karşılananlar tek satırda toplanır | Giderildi, testi var |

## Tur 4

| Test | Sonuç |
|---|---|
| Tip kontrolü, birim ve akış | Temiz, 46/46 |
| E2e ve QA'nın tamamı | 54/54 |

Bulgu yok.
