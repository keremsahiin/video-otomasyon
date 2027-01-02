# 009 Eş zamanlı ekip: Analiz

Durum: bitti (2 Ocak 2027)

## Fikir

Kullanıcı (2 Ocak 2027): Agent'lar aynı anda çalışabilsin, bu özellik hep açık olsun. Birbirleriyle fikir alışverişi yapsınlar ve gerçek bir insan gibi çalışsınlar. İstekle birlikte gelen ekran görüntüsünde yalnız metin yazarı çalışıyor, öteki yedi agent "Boşta" görünüyordu.

## Bugünkü durum (canlı sistem, 7 numaralı video, v1.5.0)

| İş | Süre | Aynı anda çalışan |
|---|---|---|
| Toplantı: 8 görüş, sonra plan | 36 sn | 4 |
| Araştırma ve metin | 209 sn | yalnız metin yazarı |
| Sayı ve iddia denetimi | 29 sn | yalnız doğruluk editörü |
| Ses ve kurgu kararları | 5 sn | 2 |
| Kağıt üstü inceleme | 18 sn | 3 |
| Metni yorumlara göre düzeltme | 105 sn | yalnız metin yazarı |
| Yeniden denetim | 20 sn | yalnız doğruluk editörü |
| Seslendirme | 79 sn sonra hâlâ sürüyordu | yalnız seslendirme yönetmeni |

- Üretim tek sıra işliyor: ses bitmeden görsel aranmıyor, görsel bitmeden kurgu başlamıyor.
- Aynı anda tek video üretiliyor. Sırada başka video olsa da boştaki agent'lar bekliyor.
- Agent'lar toplantıda birbirini duymuyor. Yorumu alan kişi yorum yanlış olsa da uygulamak zorunda.
- Aynı anda en çok 4 Claude oturumu açılıyor.
- 008 denemesinde 20 saniyelik bir video 14,2 dakikada ve 48 Claude çağrısıyla bitti. İşçinin belleği en çok 3,6 GB oldu.

## Denemeler (atılan bir konteynerde)

| Soru | Sonuç |
|---|---|
| Agent işinin ortasında başka bir agent'a soru sorabilir mi? | Evet. Metin yazarı videocuya sordu, cevap 4,8 sn'de geldi ve metinde kullanıldı |
| 8 Claude oturumu birlikte açılırsa | 3,3 sn'de bitti, bellek 79 MB'tan 369 MB'a çıktı |
| Harcanan hak ölçülebilir mi? | Evet, oturumlar 5 saatlik ve haftalık hakkın yüzdesini bildiriyor |

## Projeye etkisi

| Bölüm | Değişen |
|---|---|
| `src/worker/index.ts`, `src/core/db.ts` | İki video birlikte; aynı serinin iki bölümü birlikte üretilmez |
| `src/core/trace.ts` | Ağır işlerin sırası, sohbet kaydı |
| `src/providers/claude.ts` | 8 oturum, agent'ın arkadaşına soru sorması |
| `src/pipeline/team.ts`, `script.ts` | Toplantıda yanıt, paylaşılan araştırma, itiraz, kişilikler |
| `src/pipeline/produce.ts`, `footage.ts` | Ses ve görüntü birlikte, erken hazırlık |
| Panel | Ekip sohbeti, iki video, deneyimler |

## Riskler

- **Kilitlenme:** Soru soran agent oturumunu açık tutar. Cevap aynı sıradan yer beklerse ve bütün yerler soranlarla doluysa kimse ilerleyemez. Cevapların ayrı yeri olmalı.
- **Yarım kalan iş:** Birlikte yürüyen işlerden biri hata verince öteki arkada sürerse, video yeniden denenirken aynı dosyaya iki iş yazar. Hata, hepsi bitince bildirilmeli.
- **Bellek:** Docker'a 7,75 GB ayrılmış. Seslendirme ve kurgu teker teker yapılmalı.
- **Aynı konu iki kez:** Konusunu sistemin seçtiği iki video aynı anda seçerse aynı konu çıkabilir. Seri bölümleri de bir öncekinin metnine bakar.
- **Hak tüketimi:** Konuşmalar çağrı sayısını artırır, iki video hakkı iki kat hızlı harcar. Hak dolunca bugünkü bekleme düzeni geçerlidir. Gerçek denemede ölçülecek.
- **Boş sohbet:** Agent'lar konuşmuş olmak için konuşabilir. Söz sayısı ve uzunluğu sınırlı olmalı, her söz bir işe bağlanmalı.
- **Kişilik videoya sızabilir:** Agent'ın üslubu yalnız ekip sohbetinde kalmalı.
- **Yanlış ders:** Tek videodan çıkan ders sonrakileri bozabilir. Kullanıcı dersi görüp silebilmeli; istek her dersten önce gelmeli.

## Sorular ve kararlar

| Soru | Karar | Tarih |
|---|---|---|
| Aynı anda çalışma nereye kadar gitsin? | Hem video içinde hem iki video birden. Seslendirme ve kurgu teker teker. Hep açık, anahtarı yok | 2 Ocak 2027 |
| Fikir alışverişi nasıl olsun? | Toplantıda birbirine yanıt, iş ortasında soru, katılmadığı yoruma itiraz ve uzlaşma. Claude çağrısının yaklaşık yarısı kadar artacağı söylendi | 2 Ocak 2027 |
| İnsan gibi çalışma neleri kapsasın? | Ad ve kişilik, ekip sohbeti ekranı, sohbete kullanıcının da katılması, deneyim biriktirme | 2 Ocak 2027 |

Açık soru kalmadı.

## Kapsam dışı

- Her videoda geçerli kalıcı agent talimatı: 008'den beri backlogda. Deneyimleri agent kendisi yazar, kullanıcı yazmaz.
- İzlenme sayılarından ders çıkarma: yayınlanmış video birikince ("Sonuçlardan öğrenme", backlogda).
- Üç veya daha çok videonun birlikte üretilmesi: bellek yetmez.
