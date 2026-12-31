# 001 İlk sürüm: Review + triage

Durum: bitti, son tur bulgusuz

Testler: `pnpm test` (birim ve akış) ve `pnpm e2e` (uçtan uca). E2e'de panel, işçi, yerel ses, kurgu ve veritabanı gerçektir; Claude ve dış servisler taklittir, veriler geçici klasördedir.

## Tur 1

| Test | Sonuç |
|---|---|
| Birim ve akış | 22/22 geçti |
| E2e akış | 10/12 geçti; 2 hata testin kendisindeydi (T1, T2) |
| Kod incelemesi | 24 bulgu |

| No | Önem | Bulgu | Triage | Sonuç |
|---|---|---|---|---|
| 1 | Yüksek | Bilgisayar yeniden açılınca eski işçi numarası başka programa geçmişse otomasyon başlamıyordu | Düzelt | Giderildi, e2e testi var |
| 2 | Yüksek | Bilgisayar kapalıyken saati geçen tüm paylaşımlar açılışta peş peşe gidiyordu | Kullanıcıya soruldu: boş saatlere yay | Giderildi, testi var |
| 3 | Yüksek | Anahtar kaydedilirken işçi yarım dosya okuyup gönderileri "elle" durumuna düşürebiliyordu | Düzelt | Giderildi |
| 4 | Yüksek | "generate" kelimesi kota, "author" kelimesi oturum hatası sayılıyor, video boş yere 30 dakikada bir deneniyordu | Düzelt | Giderildi, testi var |
| 5 | Yüksek | İnternet kesilince video üç denemede hataya düşüyordu | Düzelt: beklemeye alınır | Giderildi, testi var |
| 6 | Orta | Kota dolunca sıradaki her video tek tek denenip ayrı bildirim atıyordu | Düzelt | Giderildi, e2e testi var |
| 7 | Orta | Hesabı bağlı olmayan gönderiler istatistik sırasını tıkayabiliyordu | Düzelt | Giderildi, testi var |
| 8 | Orta | Ana sayfa toplamları yalnızca son 1000 gönderiyi sayıyordu (günde 10 videoyla yaklaşık 25 gün) | Düzelt | Giderildi, QA testi var |
| 9 | Orta | Videolar ve Paylaşımlar 500 kayıttan eskisini göstermiyordu | Düzelt: sayfalama | Giderildi, QA testi var |
| 10 | Orta | Yarıda kesilen ses dosyası bitmiş sanılabiliyordu | Düzelt | Giderildi |
| 11 | Orta | Yalnızca görseli değişen video, süresi aynı kaldığı için tarayıcıda eski hâliyle görünebiliyordu | Düzelt | Giderildi, QA testi var |
| 12 | Orta | Yarıda kalan değişiklik reddedilip geri alınınca eski video yeni metinle onaya sunuluyordu | Düzelt | Giderildi, QA testi var |
| 13 | Orta | Senaryo düzeltme turunda kullanıcının "şunu değiştir" isteği unutuluyordu | Düzelt | Giderildi |
| 14 | Orta | Otomatik paylaşım açık, paylaşılacak yer seçili değilken video plansız "onaylandı" kalıyordu | Düzelt | Giderildi, testi var |
| 15 | Orta | Geçici bir veritabanı hatası işçiyi tamamen kapatabiliyordu | Düzelt | Giderildi |
| 16 | Orta | Elle eklenen serviste yoğunluk veya kesinti olunca video hataya düşüyordu | Düzelt: beklemeye alınır | Giderildi, testi var |
| 17 | Düşük | Saati geçmiş gönderide "Otomatik paylaş" hemen çalışmayabilirdi (2. bulgunun yan etkisi) | Düzelt | Giderildi |
| 18 | Düşük | Değişiklikten sonra aynı stok klip ikinci kez seçilebiliyordu | Düzelt | Giderildi |
| 19 | Düşük | "Reddet" gibi düğmelerde çift tıklama onay sorusunu atlıyordu | Düzelt | Giderildi, QA testi var |
| 20 | Düşük | Bekleyen video için "Şimdi dene" düğmesi yoktu | Düzelt | Giderildi, e2e testi var |
| 21 | Düşük | YouTube bağlanırken internet yoksa ham hata sayfası çıkıyordu | Düzelt | Giderildi |
| 22 | Düşük | Kullanıcı girdisi hataları sunucu kaydına arıza gibi yazılıyordu | Düzelt | Giderildi |
| 23 | Düşük | İlk kurulum yarıda kalırsa ikinci açılışta tamamlanmıyordu | Düzelt | Giderildi |
| 24 | Düşük | Instagram erişim anahtarının süresi dolabilir, önceden uyarı yok | Backlog | Yazıldı |
| T1, T2 | Test | Bildirim beklenmeden kontrol ediliyordu; taklit Claude geçmiş konu listesine takılıyordu | Düzelt | Giderildi |

## Tur 2

| Test | Sonuç |
|---|---|
| Birim ve akış | 27/27 geçti |
| E2e akış ve başlatıcı | 10/13 geçti; 3 hata testin kendisindeydi |

| No | Önem | Bulgu | Triage | Sonuç |
|---|---|---|---|---|
| 25 | Yüksek | Silinen kanalın hesap anahtarları kalıyor, aynı numarayı alan yeni kanal eski hesaba paylaşabiliyordu | Düzelt | Giderildi, QA testi var |
| 26 | Düşük | Bulunamayan sayfa ve beklenmeyen hata ekranı İngilizceydi | Düzelt | Giderildi, QA testi var |

## Tur 3

| Test | Sonuç |
|---|---|
| E2e akış ve başlatıcı | 13/13 geçti |

İlk QA koşusunda çıkan görünüm hataları da bu aşamada giderildi:

| No | Önem | Bulgu | Triage | Sonuç |
|---|---|---|---|---|
| 27 | Orta | Telefon genişliğinde beş sayfa, uzun yorumda masaüstü de yana taşıyordu | Düzelt | Giderildi, QA testi var |
| 28 | Düşük | Telefonda kısa sayfada menü uzuyor, sayaç yazıya yapışıyor, uzun başlık düğmeyi dışarı itiyordu | Düzelt | Giderildi, ekran görüntüsüyle kontrol edildi |

## Tur 4

| Test | Sonuç |
|---|---|
| Birim ve akış | 27/27 geçti |
| E2e akış ve başlatıcı | 13/13 geçti |
| QA | 14/14 geçti |
| Gerçek Claude ile üretim (ayrı veri klasöründe) | Geçti: 154 saniyede 55 saniyelik video, uyarı notu yok |
| Gerçek Claude ile "yalnız son sahneyi değiştir" | Geçti: 92 saniye, yalnız son sahne değişti, elle yazılan başlık korundu |
| Asıl veritabanının kopyasıyla açılış, onay ve iptal | Geçti |

Bu tur bulgusuzdu. Sonradan QA'da ve ilk verify denemesinde yeni bulgular çıktığı için aşamaya geri dönüldü.

## Tur 5 (QA ve ilk verify denemesinden dönenler)

| No | Önem | Bulgu | Triage | Sonuç |
|---|---|---|---|---|
| 29 | Orta | Hata ekranındaki "Yeniden dene" düğmesi veriyi yeniden istemediği için işe yaramıyordu | Düzelt | Giderildi, QA testi var |
| 30 | Yüksek | Otomasyon çökerse kurgu tarayıcısı arkada açık kalıyor, her seferinde yaklaşık 700 MB bellek tutuyordu | Düzelt: açılışta kapatılır | Giderildi, e2e testi var |
| 31 | Orta | Panel kapanınca açık sekme tarayıcının hata sayfasına düşüyor, yazılanlar siliniyordu | Düzelt: uyarı çıkar, panel açılınca devam eder | Giderildi, QA testi var |
| 32 | Orta | Açık sekme varken panel dakikalarca kapanmayabiliyordu | Düzelt | Giderildi, e2e testi var |
| 33 | Düşük | Tarayıcının kendiliğinden istediği simge adresi 404 veriyordu | Düzelt | Giderildi, QA testi var |

## Tur 6 (son)

| Test | Sonuç |
|---|---|
| Birim ve akış | 27/27 geçti |
| E2e akış ve başlatıcı | 13/13 geçti |
| QA | 15/15 geçti |

Bulgu yok. Aşama kapandı.
