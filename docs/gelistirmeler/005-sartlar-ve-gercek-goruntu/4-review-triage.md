# 005 Şartların karşılanması ve gerçek görüntü: Review + triage

Durum: bitti (4. tur sıfır bulgu)

## Tur 1: gerçek üretim

Kullanıcının iki isteği (Dünya Kupası, Şampiyonlar Ligi) gerçek Claude, Codex, Wikimedia ve Openverse ile, verinin kopyasında üretildi.

| No | Önem | Bulgu | Triage kararı | Sonuç |
|---|---|---|---|---|
| 1 | Yüksek | Kısa arşiv dizisinde aynı fotoğraf 5-7 saniye duruyordu | Az görüntü bir uzak bir yakın planla döner | Giderildi, testi var |
| 2 | Yüksek | Alakasız arşiv fotoğrafı seçiliyordu (kulüp arması, kapüşonlu kişi) | Bağı zayıf aday için boş liste; yerine Codex çizer | Giderildi |
| 3 | Orta | Arka plan fazla karanlıktı | Karartma görüntünün aydınlığına göre ayarlanır | Giderildi |
| 4 | Orta | 3D sütun yazıları üst üste biniyor ve küçük kalıyordu | Yerleşim yeniden yapıldı | Giderildi |
| 5 | Orta | Yazı içindeki sayılar istenen renkte değildi | Bütün rakamlar sayı rengini alır | Giderildi |
| 6 | Orta | Son izleme, istatistikleri istekle karşılaştıramıyordu | İsteğin tamamı son izlemeye verilir | Giderildi |
| 7 | Orta | Wikimedia araması aynı sözü tekrar tekrar soruyordu | 24 saatlik arama belleği | Giderildi, testi var |
| 8 | Düşük | Kaynak yazısı küçüktü, lisans yazısı kesiliyordu | Punto büyütüldü, ad kısaltılır | Giderildi |

Sonuç: Şampiyonlar Ligi isteğinde 23 şartın 21'i karşılandı, 2'sine emin olunamadı, eksik yok. Eski videoda 36 şartın 10'u eksikti. Şart sayısı farklı, çünkü istek bu sürümde yeniden ayrıştırıldı. Süre 30,0 sn.

## Tur 2: bütün testler

Birim 68/68, e2e 58/66. Kalan 8 testin 2'si, öncekinin yarıda kalması yüzünden zincirleme kaldı. Hepsi eski davranışı bekleyen testlerdi: arama belleği, yeni anahtar alanı, yeni etiket, sahne başına birden çok kare, sürenin tam tutması.

Testler yeni davranışı ölçecek biçimde düzeltildi; etkilenen beş takım 36/36 geçti.

## Tur 3: kod ve görünüm

Yedi sahne türü üç tasarımda açık ve koyu görüntü üstünde, ayrıca düz zeminde çizilip bakıldı.

| No | Önem | Bulgu | Triage kararı | Sonuç |
|---|---|---|---|---|
| 9 | Yüksek | Dört satırlık listede adlar iki satıra taşınca son satır altyazının üstüne biniyordu | Satırlar yere sığana kadar küçülür | Giderildi, testi var |
| 10 | Yüksek | Arşiv tasarımında "ş" harfinin çengeli yandaki harfe kayıyordu; 1.1.0'dan beri var | Yazı tipi tanımı değişti, harf tek parça gelir | Giderildi, testi var |
| 11 | Orta | Uzun maddeli zaman çizelgesi taşabiliyordu | Aynı küçültme | Giderildi |
| 12 | Düşük | Çok satırlı çubuk grafiğin arkasında koyu levha yoktu | Levha eklendi | Giderildi |
| 13 | Düşük | "Süre" uyarısının testi yoktu, kısa kalan hazır metne de "sığmıyor" diyordu | Uyarı ikiye ayrıldı | Giderildi, testi var |
| 14 | Düşük | Telefonda Onay listesinin başlıkları aynı hizada değildi | Üst boşluk kaldırıldı | Giderildi |

## Tur 4

Dondurulan kodda (`4d31b8f`) tip kontrolü, birim (71/71) ve e2e (66/66) baştan koşuldu, üretim ve kurgu kodu yeniden okundu. Bulgu yok.
