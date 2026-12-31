# 003 Sınırsız prompt: Review + triage

Durum: sürüyor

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
