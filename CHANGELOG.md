# Sürümler

Numara `ana.özellik.düzeltme` biçimindedir. Her geliştirme tamamlanınca artar ve git etiketi alır.

## 1.2.0 (1 Ocak 2027)

- **Codex:** Yapay zeka sahnelerini ChatGPT üyeliğinizdeki Codex çizer, ek ücret yok. Bu bilgisayardaki Codex girişi kullanılır; giriş yoksa Bağlantılar'dan yapılır.
- **Hareketli sahneler:** Arka plan ve öndeki nesne ayrı çizilir; kamera, nesne ve ortam (toz, yağmur, kar, kıvılcım, sis) ayrı hareket eder.
- **Hak koruması:** Bağlantılar'da kalan hak görünür. Sınır dolunca videolar Codex'siz üretilir ve onay ekranı bunu söyler.
- **Sahne sınırı:** Bir videodaki en çok yapay zeka sahnesi Kanal ayarlarından seçilir (varsayılan 6).

Ayrıntı: [004](docs/gelistirmeler/004-video-servisi-codex/).

## 1.1.1 (1 Ocak 2027)

- **Sınırsız istek:** İstek ve devam bölümü kutularında karakter sınırı yok. Uzun istekteki şartların hepsi üretime ve son izlemeye gider; önceden 12'den sonrası atılıyordu.
- **Hazır metin:** İstekte sahne sahne yazılmış seslendirme ve ekran yazıları kelimesi kelimesine kullanılır. Sayılar yine denetlenir, sorun varsa onay ekranında yazar.
- **Süre:** İstekte söylenen süre, konu ve kanal ayarının önüne geçer.
- **Görünüm:** İstek kutusu yazdıkça büyür, uzun metinler kısa görünüp tıklayınca açılır.
- **Son izleme:** Videoda bulunmayan müzik ve ses efekti artık karşılanmış sayılmaz.

Ayrıntı: [003](docs/gelistirmeler/003-sinirsiz-prompt/).

## 1.1.0 (31 Aralık 2026)

- **Konular:** Her konunun kendi promptu, rengi, tasarımı, sesi ve süresi olur. Videolar konu > seri > bölüm düzeninde durur, etiketle süzülür.
- **İstek kutusu:** Tek istekten birden çok video çıkabilir; seriye tek tıkla devam bölümü eklenir.
- **Arayüz:** Gruplu menü, konu ve seri sayfaları, listeden onay, arama ve süzgeçler, üretimin hangi adımda olduğu, telefona uygun menü.
- **Video:** Telifsiz gerçek fotoğraflar, haritada ilerleyen rota, zaman çizelgesi, yeni geçişler, üç tasarım.
- **Son izleme:** Bitmiş video istekle karşılaştırılır, eksik varsa bir kez kendiliğinden düzeltilir.

Ayrıntı: [002](docs/gelistirmeler/002-konular-ve-kalite/).

## 1.0.0 (31 Aralık 2026)

İlk sürüm: prompttan Türkçe dikey video üretimi, onay paneli, takvim, YouTube, Instagram ve X paylaşımı, TikTok için elle paylaşım, istatistik ve yorumlar, çoklu kanal, ek yapay zeka servisleri, yedek ve bildirim. Ayrıntı: [001](docs/gelistirmeler/001-ilk-surum/).
