# 007 Agent ekibi: Analiz

Durum: bitti (1 Ocak 2027)

## Fikir

Kullanıcı (1 Ocak 2027): İstek gelince bütün agent'lar toplanır, isteği çözümler, sonra herkes kendi işine geçer. Görevler her videoda aynıdır: telifsiz görüntü, telifsiz video, seslendirme metni, insan gibi seslendirme, kurgu, 2 genel kontrol, 1 kullanıcı gözüyle yapıcı yorum. Video kullanıcıya en az 3-4 taslak ve incelemeden geçip gelir.

## Bugünkü durum

Bugün de ayrı Claude oturumları var ama ekip değiller: planlayan, senarist, doğruluk editörü, görsel editör, son izleyen.

| İstenen görev | Bugün | Eksik |
|---|---|---|
| Toplantı | Tek oturum isteği bölümlere ayırıyor | Öteki görevlerin görüşü alınmıyor |
| Görüntü ve video | Tek görsel editör ikisini birlikte seçiyor; arama sözünü senarist yazıyor | Bulamayınca yeni arama sözü denemiyor |
| Metin | Senarist ve ayrı doğruluk editörü | - |
| Seslendirme | Her sahne aynı ses, aynı hız, tek okuma | Ton, duraklama ve vurgu kararı yok |
| Kurgu | Koddaki sabit kurallar | Geçiş, tempo ve grafik biçimi kararı yok |
| Kontrol | Tek son izleme | İkinci göz ve izleyici gözü yok |

**En önemli bulgu:** Düzeltme bugün yalnız senariste gidiyor. 3, 4 ve 5 numaralı videolarda 5 düzeltme turu yapıldı; kayda göre üç videonun da son turu "daha iyi olmadı" denip atıldı. 5 numarada eksik şart üç boyutlu sütun grafikti: kod beş maddede yatay çubuk çiziyor ve senarist bunu değiştiremiyor, aynı düzeltme iki tur boşuna istendi. Tur eklemek tek başına yetmez; her agent kendi işini gerçekten değiştirebilmeli ve yorum doğru kişiye gitmeli.

## Ses denemesi (bu bilgisayarda, 75 okuma)

| Soru | Sonuç |
|---|---|
| Hangi ses tok? | M1 (bugünkü) yaklaşık 120-153 Hz ile en ince erkek sesi. M2 92-106, M5 90-105, M3 95-117, M4 107-126 Hz. Futbol isteklerinin hepsinde "tok erkek sesi" var |
| Aynı cümle her seferinde aynı mı okunuyor? | Hayır, tonlama değişiyor. Bir okuma 1-2 saniye sürüyor; birkaç okumadan en iyisi seçilebilir |
| Kalite adımını 8'den 32'ye çıkarmak | Ölçümde fark yok, süre 4 kat |
| Noktalama | Virgül ve üç nokta okumayı 0,6-0,8 saniye uzatıyor; duraklama verilebiliyor |
| `<breath>` işareti | Uzun cümlede 4 okumanın 3'ünde kelime gibi duyuldu; kullanılmaz |

Sınır: Claude sesi duyamaz. Seslendirme agent'ı duyulan metin, hız, duraklama ve perde ölçümüne bakarak karar verir. "Kulağa insan gibi geliyor" kararını yalnız kullanıcı verebilir.

## Projeye etkisi

- `src/pipeline/`: toplantı, görev dağıtımı ve taslak turları; `produce.ts` içindeki düzeltme döngüsünün yerini alır.
- `src/providers/`: ses (ses, hız, duraklama, çoklu okuma), fotoğraf ve video seçimi.
- `remotion/`: kurgu agent'ının seçebileceği geçiş, tempo ve grafik biçimi; beş maddeli 3B sütun.
- Veritabanı: toplantı notu ve taslak geçmişi (yalnız ekleme). Panel: üretimde hangi taslakta olunduğu, onayda ekibin notları.
- Agent'lar mevcut Claude üyeliğiyle çalışır, ek ücret yok. Dosyalara ve komutlara erişmezler; yalnız web araçları açıktır.

## Riskler

- **Kullanım:** Kod akışından sayınca sorunsuz bir video bugün yaklaşık 7, üç düzeltmeli 5 numara yaklaşık 16 Claude çağrısı tutuyor (ölçüm değil, tahmin). Tam ekiple tahmin 35-40. Günde 8-10 videoda üyelik sınırı dolabilir; dolunca üretim bugünkü gibi 30 dakika bekleyip sürer.
- **Süre:** 5 numara 13 dakika sürdü. Tam ekiple tahmin 15-25 dakika.
- **Değişsin diye değiştirmek:** Her turda yorum çıkarsa video kötüleşebilir. En iyi taslak saklanmalı, kullanıcının şartı agent yorumundan önce gelmeli.
- **Aynı anda süren 006:** Aynı dosyalara dokunuyor. 007 ayrı çalışma kopyasında; 006 tamamlanınca üstüne alınır.

## Öneriler

1. Görev başına bir agent, toplam 8. Hepsi aynı modeli kullanır, görev tanımları sabittir.
2. Toplantıda sekizi aynı anda isteği okur ve kendi işi açısından görüş yazar; görüşler tek yapım planında birleşir.
3. İlk taslak kağıt üstünde incelenir: metin, görüntü listesi ve ses planı kurgudan önce düzeltilir. En ucuz düzeltme budur.
4. Her yorumun bir sahibi olur: metin senariste, görüntü görüntücüye, ses seslendirmeye, geçiş kurgucuya gider.

## Sorular ve kararlar

| Soru | Karar | Tarih |
|---|---|---|
| Kaç taslak? | 3 zorunlu (kağıt üstü, ilk kurgu, ikinci kurgu), eksik kalırsa 4. taslak; en iyi taslak saklanır | 1 Ocak 2027 |
| Tam ekip ne zaman? | Her videoda; Kanal ayarlarındaki "Tam ekip" anahtarıyla kapatılabilir, açık başlar | 1 Ocak 2027 |
| Agent sesi değiştirebilir mi? | Her videoda okuyan sesi agent seçer | 1 Ocak 2027 |

## Kapsam dışı

- Agent'ların sesi gerçekten dinlemesi: Claude ses dosyası alamıyor, ölçümle çalışılır.
- Ücretli agent barındırma hizmetleri: yalnız mevcut üyelikler kullanılır.
