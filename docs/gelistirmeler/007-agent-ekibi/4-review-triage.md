# 007 Agent ekibi: Review + triage

Durum: bitti (1 Ocak 2027), son tur bulgusuz

## Tur 1
### Çalıştırılan testler
| Test | Sonuç |
|---|---|
| Birim testleri | 72/72; yeni ekip testleri 7/7; 1.0 verisini yükseltme 2/2 |
| e2e: denetim, konu, codex, baslat | Geçti (ekip kapalı, kısa yol) |
| e2e: akis | İlk koşuda 2 ve 3 kaldı (üç üretim aynı anda koşarken 90 saniyelik süre doldu) |
| e2e: ekip | 1, 2, 3, 6 geçti; 4, 5 ve 7 kaldı |
| Kare kontrolü | 5 geçiş ve 5 sütunlu grafik, üç tasarımda |

### Bulgular
| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 1 | Yüksek | İki denetçi aynı kusuru söyleyince kusur iki kez sayılıyor, en iyi taslak seçimi bozulabiliyor | `team.ts` | Düzelt | Aynı sahne ve aynı sahip bir kez sayılır |
| 2 | Orta | Aynı yorum iki taslakta geçince "yapılmadı" işareti son taslağa da düşüyor | `team.ts` | Düzelt | İşaret yalnız yorumun çıktığı taslağa konur |
| 3 | Orta | Yalnız renk isteyen değişiklik boş yere metin yazarına gidebiliyor | `team.ts` | Düzelt | Renk kendiliğinden uygulanır, kimseye verilmez |
| 4 | Düşük | "Önceki deneme kötüleştirdi" uyarısı her yoruma ekleniyor | `produce.ts` | Düzelt | Her agent'a bir kez yazılır |
| 5 | Orta | 5 sütunlu grafikte isimler telefonda küçük | `Short.tsx` | Düzelt | Yazı büyütüldü |
| 6 | Orta | e2e testi stok anahtarı olmadan koştuğu için fotoğrafçı ve videocuyu sınamıyordu | `ekip.e2e.ts` | Düzelt | Anahtar ve görüntü denetimi eklendi |
| 7 | Orta | Denetçiler ilk sahnenin geçişi, kendiliğinden ayarlanan süre ve zaten düzeltilmiş okunuş için boşa yorum yazıyor (gerçek deneme 1) | `team.ts` | Düzelt | Bu bilgiler onlara verildi; deneme 2'de yinelenmedi |
| 8 | Orta | Metin süreye sığdırılırken her cümle üç ayrı hızda, üçer kez baştan okunuyor: 6 dakikadan uzun sürdü (gerçek deneme 1) | `produce.ts`, `voice.ts` | Düzelt | Seçilen okuma korunup kısaltılıyor |
| 9 | Orta | Tek cümlelik ses yorumunda bütün videonun sesi değişebilir | `team.ts` | Düzelt | Yorum sesi istemiyorsa ses ve müzik korunur |
| 10 | Düşük | Test, ayar formunun kabul etmediği süreyi kullanıyordu | `ekip.ts` | Düzelt | Test verisi düzeltildi |
| 11 | Orta | Tarih çizgisinin iki yanındaki yerler haritanın iki ucuna düşüyor (eski sorun, deneme 2'de denetçiler buldu) | `map.ts` | Backlog | Plan dışı |

### Gerçek deneme
Ayrı veri kopyasında, gerçek Claude, Codex, Pixabay ve Wikimedia ile iki video üretildi.

| | 1. video: en zengin 5 kulüp | 2. video: Samoa'nın yaşanmamış günü |
|---|---|---|
| Süre | 30,0 sn (istenen tam 30) | 54,5 sn (istenen 30-60) |
| Üretim | Temiz ölçülemedi: testlerle aynı anda koştu, ortasında yeni koda geçildi | 16,9 dakika |
| Claude çağrısı | 51 (bir kısmı yarıda kalan koşudan) | 48 |
| Taslaklar | 4 | 4 |
| Kurgulardaki eksik | 7, 3, 3 | 3, 1, 1 |
| İzleyici puanı | 6, 6, 6 | 7, 8, 7 |
| Onaya gelen | 4. taslak | 3. taslak (4. daha düşük puan aldı, geri alındı) |
| Okuyan ses | M2, istekteki "tok erkek sesi"; ölçülen 85-97 Hz | M4 |

Kalan eksikler onay ekranında nedeniyle görünür: 1. videoda Real Madrid sahnesindeki bayrak ve skorbord yazısı, 2. videoda kenardan kesilen ada çizimi. Ses dinlenerek değil, ölçümle denetlendi.

## Tur 2
### Çalıştırılan testler
| Test | Sonuç |
|---|---|
| Birim testleri (`pnpm test`) | Geçti |
| e2e, dört dosya aynı anda (`pnpm e2e`) | Kısa yolun bütün dosyaları geçti; `ekip-tur` 1, 2, 3 ve `ekip` 1, 2, 3, 3b kaldı |
| Gerçek deneme verisiyle onay ve kanal ekranı | Taşma ve soluk yazı yok |

### Bulgular
| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 12 | Orta | "Ekip çalışması" gerçek videoda 38 yorumla çok uzun | `parts.tsx` | Düzelt | Her taslak tek satır, yorumlar tıklayınca açılır |
| 13 | Düşük | Geri alınan taslaktan sonra kayıtta yanlış taslak numarası | `produce.ts` | Düzelt | İzlenen taslağın numarası ve geri dönüş yazılır |
| 14 | Düşük | Dört taslaklı video, dört test birden koşarken testin 5 dakikasına sığmıyor; taklit toplantı çok kısa sürdüğü için ekranda yakalanamıyor | `ekip*.ts` | Düzelt | Testin bekleme süresi uzatıldı, 2. taslak yazısı denetleniyor |

## Tur 3
006 (v1.3.1) birleştirildikten sonra koşuldu.

### Çalıştırılan testler
| Test | Sonuç |
|---|---|
| Kod okuması (`team.ts`, `produce.ts`) | Yeni bulgu yok |
| Tip kontrolü, `pnpm test` | Hatasız, 81/81 |
| `pnpm e2e` | 74/76; `akis` 8 ve `qa` takvim testi kaldı |
| "Ekip çalışması" ekranı, iki gerçek videonun verisiyle, açık ve koyu tema, 1280 ve 390 piksel | Taslaklar kapalı başlıyor; taşma ve tarayıcı hatası yok |

### Bulgular
| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 15 | Düşük | Dört test birden koşarken video testin 90 saniyesine sığmıyor | `setup.ts` | Düzelt | Üst sınır 180 saniye |
| 16 | Düşük | Test, düzeltilen linki ekran tazelenmeden okuyor; panelde link doğru güncelleniyor | `qa.e2e.ts` | Düzelt | Linkin tazelenmesi bekleniyor |

İki dosya düzeltmeden sonra yeniden koşuldu: 27/27.

## Tur 4
| Test | Sonuç |
|---|---|
| Tip kontrolü, `pnpm test` | Hatasız, 81/81 |
| `pnpm e2e` | 76/76, atlanan yok, 17 dakika |

Bulgu yok.
