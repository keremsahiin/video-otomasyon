# 002 Konular ve video kalitesi: Review + triage

Durum: bitti (6. tur sıfır bulgu)

## Tur 1

### Çalıştırılan testler

| Test | Sonuç |
|---|---|
| Tip kontrolü | Temiz |
| Birim ve akış testleri | 25/27, sonra beklenti ve kod düzeltilip 27/27 |
| E2e: konu akışı, son izleme, eski akış | İlk koşuda taklit servis ve beklenti hataları, düzeltilince geçti |
| Gerçek üretim: kullanıcının İstanbul isteği (ayrı veri klasörü) | 1. bölüm izlendi, bulgular aşağıda |

### Bulgular

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 1 | Yüksek | Wikimedia, kendini tanıtmayan araca dakikada 10 istek veriyor; fotoğraf ve harita sık sık 429 alıyordu | `net.ts` | Kullanıcıya soruldu, repo adresi yalnız Wikimedia'ya eklendi | Giderildi |
| 2 | Yüksek | Günlük hakkı dolan kaynak her sahnede yeniden bekleniyor, üretim dakikalarca duruyordu | `net.ts` | Söylenen süre geçene kadar sorulmaz | Giderildi |
| 3 | Yüksek | Commons dosya araması meşgulken fotoğraf bulunamıyordu | `photos.ts` | Konunun Vikipedi sayfası ve Commons kategorisi ikinci yol oldu | Giderildi |
| 4 | Yüksek | Takılan bir önizleme üretimi 3 dakika bekletebiliyordu | `photos.ts` | Önizleme 15, asıl fotoğraf 60 saniye | Giderildi |
| 5 | Orta | Haritada bir durağın adı başka durağa yakın düşüp karışıyordu | `map.ts`, `Short.tsx` | Etikete durak numarası | Giderildi |
| 6 | Orta | Konumu doğrulanamayan durak düşünce ötekilerin numarası kayıyordu | `map.ts` | Numara istenen sıradan gelir | Giderildi |
| 7 | Orta | Harita etiketleri 8 piksel üst üste binebiliyordu | `map.ts` | Aralıklar büyütüldü | Giderildi |
| 8 | Orta | Claude sınırında bekleyen her istek ayrı denenip ayrı bildirim yolluyordu | `plan.ts` | Hepsi birlikte bekler | Giderildi |
| 9 | Orta | Kanal silme, konusu başka kanalda kalan video varsa hata veriyordu | `db.ts` | Kanalın kendi videolarına da bakılır | Giderildi |
| 10 | Düşük | Aday fotoğraflar indirme sırasına göre diziliyordu | `photos.ts` | Arama sırası korunur | Giderildi |

## Tur 2

### Çalıştırılan testler

| Test | Sonuç |
|---|---|
| Birim ve akış | 39/39 |
| E2e: konu 5/5, son izleme 4/4, eski akış 12/12 | Geçti |
| QA: eski ekranlar 15/15, yeni ekranlar 8/10 | 3 bulgu |

### Bulgular

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 11 | Yüksek | Instagram sınırında metin sondan kesilince lisansın istediği fotoğrafçı adları düşüyordu | `platforms.ts` | Açıklama kısalır, adlar kalır | Giderildi |
| 12 | Düşük | Boşlukla başlayan `#` etiketi temizlenmiyordu | `plan.ts` | Düzeltildi | Giderildi |
| 13 | Düşük | Kapaksız kartın yazısı soluktu (4,4) | `globals.css` | Koyulaştırıldı | Giderildi |
| 14 | Düşük | Düzeltme metninde ters bölü işareti görünüyordu | `watch.ts` | Temizlenir | Giderildi |
| 15 | Orta | Düzeltmede arama sözü değişip yenisi bulunamayınca eldeki iyi fotoğraf da kayboluyordu | `produce.ts` | Aynı şeyin önceki fotoğrafı kullanılır | Giderildi |
| 16 | Orta | Gerçek videoda açılış yazısı padişahın yüzünü kapattı | `produce.ts`, `Short.tsx` | Yüz üstteyse yazı alta iner | Giderildi |
| 17 | Düşük | Tablolara "Fotoğraf" deniyor, ham yükleyici metni görünüyordu | `photos.ts` | "Görsel" yazılır, ad temizlenir | Giderildi |
| 18 | Düşük | 60 saniyelik videoya gereksiz süre uyarısı çıkıyordu | `quality.ts` | Yüzde 8 pay bırakıldı | Giderildi |

## Tur 3

### Çalıştırılan testler

| Test | Sonuç |
|---|---|
| Tip kontrolü, birim ve akış | Temiz, 40/40 |
| E2e ve QA'nın tamamı, tek komutla | 47/47 |
| Gerçek üretim: İstanbul 2. bölüm ve Tarih videosu | İzlendi, 2 bulgu |

### Bulgular

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 19 | Orta | Otomatik düzeltme bir kusuru giderirken başkasını doğurabiliyor (durak adını "Köprü" diye kısaltınca durak haritadan düştü) | `produce.ts`, `script.ts` | İki hâl karşılaştırılır, kusuru az olan kalır; yer adı tam yazılır | Giderildi |
| 20 | Düşük | Haritada yürüyüş mesafesi en üstteki durağın üstüne biniyordu | `Short.tsx`, `map.ts` | Başlığın hemen altına alındı, harita biraz indirildi | Giderildi |

## Tur 4

### Çalıştırılan testler

| Test | Sonuç |
|---|---|
| Tip kontrolü, birim ve akış | Temiz, 40/40 |
| E2e ve QA'nın tamamı | 48/48 |
| Gerçek üretim: İstanbul 2. bölüm, değişiklik isteğiyle yeniden | 6 şartın 6'sı tamam, kusur yok |
| Başlatıcı, ayrı klasörde | 1 bulgu |

### Bulgular

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 21 | Yüksek | Klasör zaten varsa başlatıcı yeni sürümün paketlerini kurmuyordu, panel açılmazdı | `Baslat.command` | Kilit dosyası yeniyse paketler kurulur | Giderildi |

## Tur 5

### Çalıştırılan testler

| Test | Sonuç |
|---|---|
| Tip kontrolü, birim ve akış | Temiz, 40/40 |
| E2e ve QA'nın tamamı | 48/48 |
| 1.0.0'dan 1.1.0'a yükseltme: temiz kopya, gerçek verinin kopyası, başlatıcının tamamı | 3 bulgu |

### Bulgular

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 22 | Kritik | Panel ve işçi veritabanını aynı anda açınca işçi "database is locked" ile düşüyor, otomasyon kapanıyordu | `db.ts` | Kilitte beklenir, gerekirse açılış baştan denenir | Giderildi |
| 23 | Orta | İki süreç boş veritabanını birlikte görürse ilk kanal iki kez eklenebilirdi | `db.ts` | Tek komutla eklenir | Giderildi |
| 24 | Orta | Yarıda kesilen sürüm yedeği tamam sayılabilirdi | `db.ts` | Geçici dosyaya yazılır, bitince adını alır | Giderildi |

`tests/acilis.test.ts` eklendi. 22. bulguyu eski kodda yakaladığı görüldü. Düzeltmeden sonra yükseltme üç kez üst üste sorunsuz geçti.

## Tur 6

| Test | Sonuç |
|---|---|
| Tip kontrolü, birim ve akış | Temiz, 42/42 |
| E2e ve QA'nın tamamı | 48/48 |

Bulgu yok.
