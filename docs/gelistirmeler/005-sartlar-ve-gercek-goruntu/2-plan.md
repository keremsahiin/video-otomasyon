# 005 Şartlar ve gerçek görüntü: Plan

Durum: bitti, 1 Ocak 2027

## Yapılacaklar

| No | İş | Nasıl doğrulanır |
|---|---|---|
| 1 | Pexels ve Pixabay'den dikey video ve fotoğraf arama; Bağlantılar'a Pixabay anahtarı. Adaylara Claude bakıp sahneye uyanı seçer | Taklit yanıtla e2e, anahtar gelince gerçek arama |
| 2 | Her sahnenin arkasında gerçek görüntü. Sıra: stok video, fotoğraf, Codex çizimi; düz zemin yalnız hiçbiri bulunamazsa veya istenirse | Birim testi; gerçek videoda düz zeminli sahne sayısı 0 |
| 3 | 3,5 saniyeden uzun sahnede görüntü 2-3 saniyede bir değişir | Zaman çizelgesi testi |
| 4 | Sayı, liste, karşılaştırma ve zaman sahneleri görüntü üstünde okunur; 3D sütun, bütün sayılarda sayaç | Kare kare inceleme, taşma testi |
| 5 | Zemin, vurgu, rakam ve yazı rengi istekten okunur; istekte yoksa konu ve kanal rengi | Birim testi, gerçek istek |
| 6 | Özgün müzik (tempo sahnelere göre yükselir, konuşmada kısılır), whoosh, bass ve açılış efekti. Klasörde müzik varsa o çalar | Ses ölçümü, kullanıcının dinlemesi |
| 7 | Son karede veri kaynağı satırı | Birim testi, kare |
| 8 | Sesin başındaki ve sonundaki boşluk kırpılır; görüntü istekteki saniyelerde değişir, "tam 30 saniye" 30 saniye olur | Ölçüm: en çok 0,2 sn sapma |
| 9 | Üretimden önce her şart ayrılır: yapılabilir veya yapılamaz (nedeniyle). Yapılamayanlar seri ve onay ekranında baştan yazar | Birim testi, e2e |
| 10 | Çözünürlük, kare hızı, süre, sahne saniyesi, müzik, efekt ve renk ölçülerek denetlenir. Son izleme sahne başına birden çok kareye bakar; "anlaşılamadı" artık karşılandı sayılmaz, ayrı görünür | Bilerek bozulmuş videolarla test |
| 11 | Eksikte en çok 3 düzeltme turu. Yalnız değişen sahneler yenilenir, en az eksikli hâl kalır | e2e: 1, 2 ve 3 turda düzelen, hiç düzelmeyen |
| 12 | Gerçek deneme: Şampiyonlar Ligi isteği veri kopyasında yeniden üretilir, eskisiyle karşılaştırılır | Video, şart sayısı, süre |
| 13 | v1.3.0, `CHANGELOG.md`, kararlar, backlog, GitHub; panel yeni sürümle açılır | Etiket ve uzak repo karşılaştırması |

## Plan review

**Artılar**
- Şikayetin iki nedenine de dokunuyor: düz zeminler kalkar, karşılanmayan 10 şartın her birinin karşılığı var.
- Görüntü, ses ve fotoğraf için dosya saklama düzeni hazır; düzeltme turlarında yalnız değişen iş yapılır.
- Ek ücret yok, yeni Python paketi gerekmiyor (`numpy` kurulu).

**Eksiler**
- İndirme, seçim ve düzeltme turları üretimi uzatır, Claude kullanımını artırır. En kötü durumda video 3 kez yeniden kurulur.
- Stok görüntü geneldir: belirli maç veya futbolcu bulunmaz.
- Üretilen müzik stüdyo kaydı kadar zengin değildir.
- Anahtar girilmeden 1. madde gerçek aramayla denenemez.

**Plandaki düzeltmeler**
- Farklı boyuttaki videolar kurguyu yavaşlatır; indirilen klip önce 1080x1920, 30 kareye çevrilir.
- Pixabay sonuçların 24 saat saklanmasını istiyor; arama sonuçları saklanacak.
- Hazır seslendirme bir sahnenin süresine sığmazsa görüntü yine istenen saniyede değişir, ses kısa süre sonraki sahneye taşar. Kelime atılmaz.
- "Yalnız CC0, kamu malı ve CC BY" kararı, Pexels ve Pixabay lisanslarını kapsayacak biçimde güncellenecek.

## Onay

Kullanıcı 1 Ocak 2027'de onayladı: "Evet, onaylıyorum". Pexels ve Pixabay anahtarlarını sonra girecek; o zamana kadar ikisi taklit yanıtlarla test edilir, gerçek denemede görüntüler Wikimedia, Openverse ve Codex'ten gelir.
