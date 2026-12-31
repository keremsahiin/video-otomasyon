# 002 Konular ve video kalitesi: Plan

Durum: onaylandı. Hedef sürüm: 1.1.0

## Yapılacaklar

### Düzen
| No | İş | Nasıl doğrulanır |
|---|---|---|
| K1 | Konu: ad, prompt, renk, tasarım, ses, süre, günlük üretime katılma. Boş bırakılan ayar kanaldan gelir. Mevcut videolar "Genel" konusuna taşınır | Asıl veritabanının kopyasında taşıma testi, QA |
| K2 | Seri: girilen istek bir seri açar. Claude isteği okur, şartları çıkarır, gerekirse bölümlere ayırır ve sıraya alır | E2e: iki videolu istek iki bölüm açar |
| K3 | Devam bölümü: bir seriye veya tek videoya yeni bölüm; önceki bölümleri bilir, tekrar etmez | E2e |
| K4 | Etiketler: yapay zeka önerir, elle düzenlenir, kütüphane etikete göre süzülür | E2e, QA |
| K5 | Günlük üretim açık konular arasında sırayla döner | Birim testi |

### Arayüz
| No | İş | Nasıl doğrulanır |
|---|---|---|
| A1 | Gruplu sol menü: Üretim, Konular (bekleyen sayısıyla), Yayın, Ayarlar. Telefonda açılır menü | QA |
| A2 | Konu sayfası: istek kutusu, seriler ve bölümleri, tekil videolar, konu ayarları | QA |
| A3 | Seri sayfası: istek, şartlar, bölümler, devam bölümü, sıradaki bölümü çıkarma | QA |
| A4 | Onay: solda konuya göre liste, sağda video; karar verince sıradakine geçer | E2e, QA |
| A5 | Kütüphane: arama; konu, durum ve etiket süzgeci | QA |
| A6 | Ana sayfa: istek kutusu, üretimin hangi adımda olduğu, konu özetleri | QA |
| A7 | Video sayfası: konu ve seri yolu, önceki ve sonraki bölüm, konu değiştirme | QA |

### Video kalitesi
| No | İş | Nasıl doğrulanır |
|---|---|---|
| V1 | Telifsiz fotoğraf: Wikimedia, yedek Openverse. Yalnız CC0, kamu malı ve CC BY. Claude adaylara bakıp seçer, kadrajın odağını verir. Fotoğrafçı adı ekranda ve açıklamada yazar | Lisans süzgeci birim testi, gerçek üretim |
| V2 | Harita: yerlerin koordinatı bulunur ve çapraz kontrol edilir, harita konunun renkleriyle çizilir, rota ilerler. Yürüme mesafesinde gerçek yol kullanılır | Birim testi, gerçek üretim |
| V3 | Zaman çizelgesi sahnesi ve çeşitli geçişler | Kare kontrolü |
| V4 | Üç tasarım: Enerjik (bugünkü), Arşiv (kâğıt dokulu, tırnaklı yazı; tarih için), Sade (açık ve ferah) | Kare kontrolü |
| V5 | İstek takibi: şartlar senariste verilir. Bitmiş videonun karelerine Claude bakar; eksik varsa bir kez düzeltir, kalanı onay ekranında gösterir | Birim ve e2e testi, gerçek üretim |
| V6 | Aynı İstanbul isteği yeniden üretilip eskisiyle karşılaştırılır (ayrı veri klasöründe) | Gerçek üretim |

### Sürüm
| No | İş |
|---|---|
| S1 | `/kerem` komutu, sürüm kuralı, CHANGELOG, panelde sürüm numarası |
| S2 | v1.1.0 etiketi ve GitHub'a gönderim |

## Plan review

Plan mevcut kodla karşılaştırıldı, riskli üç parça denendi: Claude'un kareye bakması (6 sn, eksikleri doğru buldu), haritanın kendi tasarımımızla çizilmesi (18 parça, 1,7 sn), gerçek yürüyüş yolu (çalışıyor).

### Artılar
- Mevcut üretim hattı korunuyor: içeriğe göre adlandırılan ara dosyalar sayesinde son izlemeden sonraki düzeltme yalnız değişen sahneleri üretir.
- Fotoğraf ve harita için yeni anahtar veya ücret yok.
- Konu ayarları kanal ayarlarının üstüne yazılır; tek kanallı kullanım değişmez.

### Eksiler ve riskler
| Risk | Plana yansıyan |
|---|---|
| Video başına süre uzar (fotoğraf seçme ve son izleme) | Fotoğraflar tek çağrıda seçilir, düzeltme en çok bir kez yapılır |
| Dış kaynaklar yoğun olabilir | Tekrar deneme, yedek kaynak; fotoğraf yoksa sahne grafiğe döner |
| Yanlış koordinat haritayı bozar | Claude'un yaklaşık konumuyla karşılaştırılır, uyuşmayan yer çizilmez |
| Yürüyüş yolu bazen dolanıyor (denemede denize saptı) | Yol kuş uçuşunun iki katını aşarsa doğrudan çizgi kullanılır |
| Harita parçalarının birleşim izleri görünüyor (denemede çıktı) | Her parça ayrı çizilir |
| Eski veri | Taşıma yalnız ekler, silmez; önce yedek alınır |
| Konu sayısı artınca menü uzar | Menü kendi içinde kayar |

## Onay

Kullanıcı 31 Aralık 2026 tarihinde planın tamamını onayladı: "Evet, onaylıyorum".
