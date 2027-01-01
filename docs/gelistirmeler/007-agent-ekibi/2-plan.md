# 007 Agent ekibi: Plan

Durum: bitti, onaylandı (1 Ocak 2027)

## Ekip

Her agent ayrı bir Claude oturumudur. Hepsi aynı modeli kullanır; görev tanımı her videoda aynıdır. Dosya ve komut erişimleri yoktur.

| Agent | İşi | Gerçekten değiştirebildiği |
|---|---|---|
| Fotoğrafçı | Telifsiz fotoğraf bulur | Arama sözü, seçilen fotoğraf |
| Videocu | Telifsiz video bulur | Arama sözü, seçilen video |
| Metin yazarı | Araştırır, seslendirme metnini ve sahneleri yazar | Metin, sahne türü, ekran yazısı |
| Seslendirme yönetmeni | Sesi ve okunuşu yönetir | Okuyan ses; sahne başına hız, duraklama, yabancı kelimenin okunuşu |
| Kurgucu | Geçiş, tempo, müzik | Sahne geçişi, çekim sıklığı, grafik biçimi, müziğin havası, efektler |
| 1. denetçi | Bütün videoyu kontrol eder, istekteki şartlardan başlar | - |
| 2. denetçi | Bütün videoyu kontrol eder, karelerden ve ölçümlerden başlar | - |
| İzleyici | Kaydırıp geçecek biri gözüyle izler, puan verir, yapıcı yorum yazar | - |

Bugünkü doğruluk editörü ayrıca çalışmaya devam eder.

## Bir videonun yolu

1. **Toplantı:** Sekiz agent isteği kendi işi açısından okur. Görüşler, her göreve yönerge veren tek yapım planında birleşir.
2. **1. taslak, kağıt üstünde:** Metin, görüntü listesi, ses ve kurgu planı. İki denetçi ve izleyici inceler, yorumlar sahibine gider, düzeltilir.
3. **2. taslak, ilk kurgu:** Video üretilir, üçü izler, herkes kendi payına düşeni düzeltir.
4. **3. taslak, ikinci kurgu:** Yeniden üretilir ve izlenir.
5. **4. taslak:** Yalnız 3. taslakta hâlâ karşılanmayan şart veya ciddi kusur varsa.
6. En iyi taslak onayınıza gelir; ekibin notları yanında görünür.

## Yapılacaklar

1. **Ekip ve toplantı** (`src/pipeline/team.ts`): görev tanımları, aynı anda en çok 4 oturum, ortak yapım planı. Doğrulama: birim testi; gerçek istekle toplantı çıktısının okunması.
2. **Taslak döngüsü** (`produce.ts`): kağıt üstü inceleme, en az iki kurgu, gerekirse üçüncüsü; her adım kaydedilir, yarıda kalırsa kaldığı yerden sürer. En iyi taslak: en az eksik, eşitse izleyici puanı yüksek olan. Doğrulama: e2e'de taslak sayısı, yarıda kesme ve kötüleşen taslak.
3. **İnceleme ve görev dağıtımı:** Her yorumun sahnesi, sahibi ve istenen düzeltmesi olur. Denetçilerden biri bile "eksik" derse şart eksiktir. İstekteki şart, agent yorumundan önce gelir; istenen metin ve sayı değiştirilmez. Doğrulama: birim testi.
4. **Fotoğrafçı ve videocu** (`photos.ts`): kaynaklar ikiye ayrılır, ikisi aynı anda arar ve uygunluk puanı verir; iyi olan kazanır, eşitse video. Bulamayan agent kendi arama sözüyle bir kez daha dener. Beğenilmeyen görüntü aynı videoda yeniden seçilmez. Doğrulama: birim testi, e2e.
5. **Seslendirme yönetmeni** (`voice.ts`, `ses.py`): on sesten seçer, aynı serinin önceki sesi kendisine söylenir. Hız 0,9-1,15 arası; yalnız noktalama ve okunuş değişir, kelimeler değişmez. Her cümle 3 kez okunur; tonu en canlı ve öteki sahnelerle uyumlu okuma seçilir, yanlış duyulan elenir. ElevenLabs'te tek okuma kalır (ücretli). Doğrulama: birim testi, ölçüm, örnekleri sizin dinlemeniz.
6. **Kurgucu** (`Short.tsx`): beş geçişten seçer, çekim sıklığını belirler, sütun veya çubuk grafik seçer; üç boyutlu sütun beş maddeye çıkar. Karar yoksa bugünkü kurallar geçerlidir. Doğrulama: her seçeneğin karesine bakmak.
7. **"Şunu değiştir":** İstek önce görevlere dağıtılır ("ses daha yavaş olsun" yönetmene gider), yalnız ilgili iş yenilenir. Kağıt üstü inceleme yapılmaz; bir kurgu, eksik varsa en çok iki düzeltme. Doğrulama: e2e.
8. **Ayar:** Kanal ayarlarında "Tam ekip" kutusu, açık başlar. Kapalıyken bugünkü yol aynen çalışır. Ses alanında, ekip açıkken sesi agent'ın seçtiği yazar. Doğrulama: e2e ve QA.
9. **Panel:** Üretimde "2. taslak: Kurgu" gibi hangi taslakta olunduğu; onay ekranında "Ekip çalışması" bölümü: yapım planı, her taslakta kim ne dedi, ne yapıldı, izleyici puanı. Doğrulama: e2e, açık ve koyu tema, telefon görünümü.
10. **Veritabanı:** `videos.team` ve `channels.team` sütunları; yalnız ekleme. Doğrulama: 1.3 verisinin yükseltilmesi testi.
11. **Testler:** Mevcut e2e testleri kısa yolu sınamaya devam eder (ekip kapalı); yeni `ekip.e2e.ts` tam ekibi sınar.
12. **Gerçek deneme:** Ayrı veri kopyasında iki gerçek istek (biri futbol) tam ekiple üretilir; süre, çağrı sayısı ve taslaklar arası fark ölçülür.
13. **Sürüm 1.4.0:** 006'nın bitmiş hâli (1.3.1) alınır, testler, tarama, GitHub.

## Plan review

Plan mevcut kodla karşılaştırıldı.

### Artılar
- Metin ve şart hataları video üretilmeden, kağıt üstünde yakalanır.
- Boşa dönen düzeltme turlarının nedeni giderilir: yorum, o şeyi değiştirebilen agent'a gider.
- "Tok erkek sesi" ve "üç boyutlu grafik" gibi bugün karşılanamayan şartlar karşılanabilir olur.
- Ara dosyalar içeriğe göre adlandığı için yeni taslakta yalnız değişen ses ve görüntü yenilenir.

### Eksiler ve riskler
- Claude kullanımı tahminen 2-5 kat artar, video başına süre 15-25 dakikaya çıkar. Madde 12'de ölçülecek.
- Ses kararı ölçüme dayanır; agent sesi duyamaz. Son söz sizde.
- Her videoda ses değişirse kanalın tanınan tek sesi olmaz (kararınız böyle; ekip kapatılınca kanal sesi geçerlidir).
- İki denetçi aynı şeye farklı karar verebilir; kuşkulu olan eksik sayılır, bu yüzden 4. taslak sık yapılabilir.

### Plana yansıyan değişiklikler
- Sekiz oturum birden açılacaktı; bilgisayarın 16 GB belleği için aynı anda 4'e indirildi.
- Agent kararları ayrı bir yerde değil senaryonun içinde saklanır: en iyi taslağa dönülünce ses, görüntü ve kurgu kararları da birlikte döner.
- Nefes ve gülme işaretleri çıkarıldı; denemede kelime gibi duyuldu.
- Metin yazarı bir sahneyi değiştirince o sahnenin ses ve kurgu kararı da yenilenir, ötekiler korunur.
- İzleyici ilk kurguda en az bir iyileştirme yazar; yoksa ikinci kurgu aynı video olurdu.

## Onay

1 Ocak 2027: "Evet, onaylıyorum".
