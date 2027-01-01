# 005 Şartlar ve gerçek görüntü: Analiz

Durum: bitti, 1 Ocak 2027

## Fikir

Kullanıcı (1 Ocak 2027): "videolarda şartların koşulsuz karşılanması", telif sorunu olmayan fotoğraf ve videoların sık kullanılması, daha profesyonel görünüm. "Mevcut videolarımızda sadece renkli arka tema ve yazı var bu da çekici değil!"

## Bugünkü durum

- Kullanıcının 4 videosunda 28 sahne var: 4 fotoğraf, 1 harita, 23 düz zemin üstünde yazı veya grafik. Hareketli gerçek görüntü hiç yok.
- Şampiyonlar Ligi videosunda (no 4) 36 şartın 10'u karşılanmadı.

| Karşılanmayan şart | Nedeni | Çözüm |
|---|---|---|
| Sinematik görünüm | Sayı, liste ve grafik sahneleri düz zemin üstünde | Her sahnenin arkasında gerçek video veya fotoğraf |
| Siyah, beyaz, neon yeşil; rakamlar yeşil | Renk yalnız konu ayarından geliyor | Renkler istekten okunur; zemin, rakam ve yazı rengi ayrı |
| 3D grafik, sayaç | Grafikler düz | 3D sütun; bütün sayılar sayarak yükselir |
| Müzik, yükselen tempo | `data/muzik` boş | Özgün müzik bu bilgisayarda üretilir |
| Whoosh, bass | Ses efekti yok | Geçiş ve büyük sayı efektleri üretilir |
| Son karede veri kaynağı | Yazacak yer yok | Kaynak satırı |
| Sahne saniyeleri, tam 30 saniye | Her sahnenin sesinde 0,7-1 sn boşluk var; 6 sahnede yaklaşık 5 sn | Boşluk kırpılır, görüntü istenen saniyede değişir |

- Son izleme "karelerden anlaşılamıyor" dediği şartı karşılanmış sayıyor (çözünürlük, kare hızı, hareket). Bunlar ölçülebilir.
- Eksik bulununca yalnız bir düzeltme turu var ve yalnız senaryo değişebiliyor.

## Kaynaklar

| Kaynak | Anahtar | Denemede görülen |
|---|---|---|
| Wikimedia Commons videoları | Gerekmez | Doğa, şehir ve uzay için yeterli; futbolda çok az. Arama sık sık "meşgul" döndü |
| Pexels | Ücretsiz | Fotoğraf ve dikey video. Saatte 200, ayda 20.000 istek |
| Pixabay | Ücretsiz | Fotoğraf ve video. Dakikada 100 istek, sonuç 24 saat saklanmalı |
| İnternetteki "telifsiz" müzik | - | YouTube Content ID yine uyarı verebiliyor; bu yüzden özgün müzik veya YouTube Ses Kitaplığı |

## Riskler

- Gerçek maç görüntüsü telifli: Şampiyonlar Ligi golleri kullanılamaz. Genel futbol görüntüsü (koşu, şut, tribün) kullanılır ve gerçek maç gibi sunulmaz.
- "Koşulsuz" tek başına söz verilemez: telifli görüntü veya uydurma veri isteyen şart karşılanamaz. Bunlar üretimden önce ayrılıp söylenmeli.
- Video başına süre ve indirme artar.

## Denemeler

- Özgün müzik ve efekt 1 saniyede üretildi, 4 numaralı videonun kopyasına konuşmada kısılacak biçimde karıştırıldı. Beğeni kullanıcıda.
- 5. sahne gerçek fotoğraf, neon yeşil ve 3D sütunla taslak olarak çizildi.

## Sorular ve kararlar

| Soru | Karar | Tarih |
|---|---|---|
| Görüntü kaynağı | Pexels ve Pixabay (ücretsiz anahtar); bulunamazsa Wikimedia ve Codex | 1 Ocak 2027 |
| Müzik ve efekt | Klasörde müzik varsa o, yoksa sistem üretir; efektler hep üretilir | 1 Ocak 2027 |
| Eksik şart | En çok 3 düzeltme turu; kalan eksik nedeniyle onaya gelir | 1 Ocak 2027 |
| Sayı ve grafik sahneleri | Taslaktaki gibi: karartılmış gerçek görüntü üstünde 3D sütun ve sayaç; düz zemin yalnız istenirse | 1 Ocak 2027 |

## Kapsam dışı

- Dönen gerçek 3D dünya küresi ve 3D modeller: backlogda kalıyor, bu sürümde yalnız 3D grafik var.
