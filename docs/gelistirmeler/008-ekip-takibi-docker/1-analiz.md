# 008 Ekip takibi ve Docker: Analiz

Durum: bitti (1 Ocak 2027)

## Fikir

Kullanıcı (1 Ocak 2027): Agent'ların ne yaptığını görmek, gerektiğinde onları kontrol etmek ve geçmişlerini okumak istiyor. Her videonun agent geçmişi ayrı tutulacak. Ayrıca sistem açık Terminal pencerelerinde değil, Docker'da `video-otomasyon` adı altında derlenip çalışacak.

## Bugünkü durum

- Panelde agent çalışmasından yalnız sonuç görünüyor: toplantı planı, taslak puanları ve yorumlar. Kimin şu an çalıştığı, neyi aradığı, işinin kaç saniye sürdüğü kayıtlı değil.
- 6 numaralı video bugün tam ekiple 20 dakikada üretildi, 4 taslak ve 44 yorum çıktı. Bu 20 dakikada panelde yalnız "3. taslak: Görseller" gibi tek satır görünüyordu.
- Yeni bir değişiklik isteği eski taslakların kaydını siliyor.
- Süren üretim durdurulamıyor. Agent'a doğrudan söz söylenemiyor; "Şunu değiştir" yalnız video bitince açılıyor.
- `Baslat.command` Terminal penceresine bağlı: pencere kapanınca otomasyon da kapanıyor.

## Docker denemesi (bu bilgisayarda, atılan bir deneme imajıyla)

| Soru | Sonuç |
|---|---|
| Ses, kurgu, Claude ve Codex Linux konteynerinde çalışıyor mu? | Evet, dördü de çalıştı. Aynı kare Mac'te ve Docker'da gözle aynı |
| Yavaşlama | 10 saniyelik kurgu 12,6 yerine 15,0 sn; 6 cümlenin sesi 37,6 yerine 47,3 sn |
| İlk derleme | 7 dakika, 4,7 GB |
| Veritabanı Mac klasöründe kalabilir mi? | Hayır. İki konteyner aynı anda yazınca biri `disk I/O error` ile kapandı. Docker diskinde aynı deneme, biri zorla kapatılsa da, hatasız bitti |

## Docker'ın bozacağı, çözülmesi gereken şeyler

| Bugün | Docker'da |
|---|---|
| Mac bildirimi ve uykuyu engelleme | Konteynerden yapılamaz; Mac yardımcısı gerekir |
| Codex girişi tarayıcıdan bilgisayara geri döner | Konteynere ulaşmaz; kodla giriş kullanılır (Codex destekliyor) |
| Yayın saatleri ve "bugün" Mac saatine göre | Konteyner saati UTC'dir; saat dilimi verilmeli |
| İşçinin tek olduğu süreç numarasından anlaşılıyor | Konteynerde numaralar her açılışta aynı; işçi kendini başkası sanıp açılmaz |
| `.env` yenisiyle değiştirilerek yazılıyor | Tek dosya olarak bağlanırsa yazılamaz; kendi klasörüne taşınmalı |
| `localhost` adresli ek servisler | Konteynerin kendisini gösterir; Mac'e çevrilmeli (şu an kayıtlı ek servis yok) |

## Riskler

- Üretimin yarısında durdurma, hatayı yakalayıp "görsel bulunamadı" diye süren yerlerde videoyu eksik bitirebilir. Durdurma isteği bu yakalamalardan geçmeli.
- Geçişte veritabanı taşınır. Eski hâli silinmez, `data/yedek` altında kalır.
- Docker Desktop'a 7,75 GB bellek ayrılmış. Ses, kurgu ve dört Claude oturumu aynı anda sığmalı; gerçek üretimde ölçülecek.
- Sürüm geliştirilirken canlı sistem çalışıyor; geliştirme ayrı çalışma kopyasında yapılır.

## Sorular ve kararlar

| Soru | Karar | Tarih |
|---|---|---|
| Agent'lar nasıl kontrol edilsin? | Durdur, sürdür ve yeniden yaptır; agent'a not yaz; plan onayı (kapalı başlayan anahtar) | 1 Ocak 2027 |
| Bildirim ve uyanık tutma | Mac'te penceresiz küçük bir yardımcı yapar | 1 Ocak 2027 |

## Kapsam dışı

- Her videoda geçerli kalıcı agent talimatı: kullanıcı seçmedi, backloga yazıldı.
- 1.5.0'dan önceki videoların ayrıntılı geçmişi: kaydedilmediği için geri getirilemez. Taslakları ve yorumları görünür.
