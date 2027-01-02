# Sürümler

Numara `ana.özellik.düzeltme` biçimindedir. Her geliştirme tamamlanınca artar ve git etiketi alır.

## 1.6.0 (2 Ocak 2027)

- **Aynı anda çalışan ekip:** Plan çıkınca yedi agent birlikte başlar: üçü araştırmayı bölüşür, fotoğrafçı ve videocu arşivlere bakar, seslendirme yönetmeni ile kurgucu metin yazarına öneri verir. Ses okunurken görüntüler aranır, metin düzeltilirken değişmeyen sahneler hazırlanır.
- **İki video birlikte:** Sırada iş varsa iki video yan yana üretilir. Seslendirme ve kurgu bilgisayarı doldurduğu için sırayla yapılır.
- **Fikir alışverişi:** Agent'lar toplantıda birbirine yanıt verir, iş ortasında arkadaşına soru sorar, katılmadığı yoruma itiraz eder. Yorumu yazan vazgeçer, ısrar eder veya orta yol bulur.
- **Ekip sohbeti:** Her agent'ın adı ve huyu var; konuşmaları videonun ekip sayfasında mesajlaşma grubu gibi akar. Siz de yazarsınız, ilgili agent cevap verir. Hazır videoda değişiklik ancak siz düğmeye basınca başlar.
- **Deneyim:** Onayladığınız veya reddettiğiniz her videodan sonra ekip kısa dersler çıkarır ve sonraki videolarda hatırlar. Dersler Ekip sayfasında okunur ve silinir.
- **Süre:** Sakin bir bilgisayarda 20 saniyelik iki video birlikte 9,8 dakikada bitti. Önceki sürümde tek video 14,2 dakika sürmüştü.
- **Düzeltme:** Fotoğraf yana kayarken ekranın kenarında siyah şerit açılmıyor.

Ayrıntı: [009](docs/gelistirmeler/009-es-zamanli-ekip/).

## 1.5.0 (1 Ocak 2027)

- **Ekip sayfası:** Hangi agent'ın ne yaptığı canlı görünür: uğraştığı iş, yaptığı web araması, geçen süre.
- **Her videonun ayrı geçmişi:** Taslak taslak kim ne yaptı, ne kadar sürdü, sonucu ne oldu. Agent'a giden ve ondan gelen tam metin açılıp okunur.
- **Kontrol:** Video durdurulup kaldığı yerden sürdürülür. Çalışan iş kesilip yeniden yaptırılır. Tek bir agent'a not yazılır; video hazırsa yalnız o agent çalışır.
- **Plan onayı:** Kanal ayarlarından açılırsa üretim toplantıdan sonra durur, planı düzeltip onaylarsınız.
- **Docker:** Sistem Docker Desktop'taki `video-otomasyon` grubunda çalışır, Terminal penceresi açık kalmaz. Çökerse kendiliğinden kalkar. Üretim yaklaşık beşte bir yavaşlar.
- **Mac yardımcısı:** Bildirimleri gösterir, üretim sürerken Mac'i uyanık tutar, istenirse oturum açılınca Docker'ı başlatır. Penceresizdir.
- **Codex girişi:** Panelde verilen kodla yapılır.
- **Taşınan veriler:** Veritabanı Docker diskine, anahtarlar `data/gizli` klasörüne. Taşımayı `Baslat.command` yapar, eski veritabanı `data/yedek/docker-oncesi` klasöründe kalır.

Ayrıntı: [008](docs/gelistirmeler/008-ekip-takibi-docker/).

## 1.4.0 (1 Ocak 2027)

- **Agent ekibi:** Her videoda sekiz agent çalışır: fotoğrafçı, videocu, metin yazarı, seslendirme yönetmeni, kurgucu, iki denetçi ve bir izleyici. Önce isteğinizi birlikte okuyup ortak plan yaparlar.
- **Taslaklar:** Video size gelmeden en az 3 taslaktan geçer: kağıt üstünde, ilk kurgu, ikinci kurgu. Eksik kalırsa 4. taslak yapılır, en iyi taslak saklanır.
- **Yorumlar sahibine gider:** Görüntüyle ilgili yorum fotoğrafçıya veya videocuya, okunuş seslendirme yönetmenine, geçiş kurgucuya. "Şunu değiştir" isteği de böyle dağıtılır.
- **Seslendirme:** Okuyan ses her video için seçilir; hız, duraklama ve yabancı kelimelerin okunuşu ayarlanır. Her cümle üç kez okunur, en canlı ve doğru okuma kalır.
- **Kurgu:** Geçişler, görüntünün değişme hızı ve müziğin havası videoya göre seçilir. 3D sütun grafik artık 5 maddeyi de gösterir.
- **Onay ekranı:** "Ekip çalışması" bölümünde plan, her taslağın yorumları ve izleyicinin puanı görünür.
- **Ayar:** Ekip Kanal ayarlarından kapatılabilir; o zaman önceki tek denetçili kısa yol çalışır.

Ayrıntı: [007](docs/gelistirmeler/007-agent-ekibi/).

## 1.3.1 (1 Ocak 2027)

- **Daha çok gerçek görüntü:** Genel sahnelerde 4 yerine 14 adaya bakılır. Gerçek Pixabay denemesinde boş kalan futbol sahneleri doldu.
- **Gerçek çekim önce:** Pixabay'deki yapay zeka görselleri elenir; gerçek çekim varsa çizim ve 3D canlandırma seçilmez.
- **Netlik:** Yatay videoların 1440 satırlık kopyası indirilir (60 MB altındaysa).
- **Futbol araması:** Amerikan futbolu görüntüleri gelmesin diye "soccer" aranır.
- **Son sahne:** Veri kaynağı yazısı artık alttaki başlığın üstüne binmez.
- **Bağlantılar:** Pixabay'in tek başına yettiği, Pexels'in şu an yeni anahtar vermediği yazar.

Ayrıntı: [006](docs/gelistirmeler/006-pixabay-gercek/).

## 1.3.0 (1 Ocak 2027)

- **Gerçek görüntü:** Sayı, liste ve grafik sahnelerinin arkasında da telifsiz video veya fotoğraf akar, 2-3 saniyede bir değişir. Kaynaklar Pexels, Pixabay, Wikimedia ve Openverse; uygun kare yoksa Codex çizer.
- **Şartlar:** İstekteki süre tam tutar, görüntü istenen saniyede değişir, renkler istekten gelir, veri kaynağı son sahnede yazar.
- **Denetim:** Süre, kare hızı, kesmeler, müzik ve renk ölçülür. Kanıtı olmayan şart artık karşılandı sayılmaz. Eksik varsa en çok 3 tur düzeltilir, en iyi hâl saklanır.
- **Yapılamayacak istekler:** Telifli maç görüntüsü veya 4K gibi istekler üretim bitmeden nedeniyle gösterilir.
- **Ses:** Her videoya özgün müzik, whoosh ve bass efektleri; konuşurken müzik kısılır. Cümle aralarındaki uzun boşluklar kalktı.
- **Görünüm:** 3D sütun grafik, ekrandaki sayılarda sayaç, karartılmış görüntü üstünde okunur yazı. Uzun listeler altyazıya taşmaz.
- **Türkçe harf:** Arşiv tasarımında "ş" harfinin çengelinin yandaki harfe kayması düzeldi.

Ayrıntı: [005](docs/gelistirmeler/005-sartlar-ve-gercek-goruntu/).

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
