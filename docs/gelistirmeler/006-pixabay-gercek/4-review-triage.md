# 006 Pixabay ile gerçek görüntü: Review + triage

Durum: bitti (3. tur sıfır kod bulgusu)

## Tur 1: kod, testler ve gerçek üretim

Kod satır satır okundu. Birim 72/72, e2e 66/66. Şampiyonlar Ligi isteği gerçek Claude, Codex ve Pixabay ile verinin kopyasında üretildi: 30,0 sn, 24 şartın 21'i karşılandı, 1'inden emin olunamadı, 2'si eksik. Üretim üç düzeltme turuyla 20 dakika sürdü.

| No | Önem | Bulgu | Triage kararı | Sonuç |
|---|---|---|---|---|
| 1 | Yüksek | Son sahnede kaynak yazısı başlığın ikinci satırına biniyor; iki eksik şartın nedeni de bu. v1.3.0'dan beri var, düzeltme turları senaryoyu değiştirebildiği için gideremiyor | Başlık kaynak yazısının üstünde biter | Giderildi, testi var; 7 zor sahne çizilip bakıldı |

Görüntü kaynağı: beş sahnenin arkasında Pixabay video ve fotoğrafları (6 ayrı üretici), açılışta Codex çizimi.

## Tur 2: düzeltilmiş kodla aynı video ve gerçek aramalar

| No | Önem | Bulgu | Triage kararı | Sonuç |
|---|---|---|---|---|
| 2 | Orta | Tribün fotoğrafında 2012'de kapanan bir şirketin reklamı okunuyor | Reklamı rahat okunan kare en sona kalır. Kesin yasak denendi, sahneleri boşalttığı için bırakıldı | Giderildi; iki aramada da reklamsız tribün seçildi |
| 3 | Yüksek | Planlanan "düşük kaliteli işaretliler sona" sıralaması iyi futbol videolarını ilk 10'un dışına itiyor; 6 sahnenin 2'si boş | Sıralama kaldırıldı (kullanıcı onayladı) | Giderildi; temiz bellekle iki denemede 6/6 |

## Tur 3: sıfırdan gerçek üretim

Aynı istek son kodla baştan üretildi: 30,0 sn, 22 şartta eksik yok, 1'inden emin olunamadı (sesin "tok ve enerjik" olması ölçülemiyor). Görüntüler 7 ayrı Pixabay üreticisinden, açılış Codex çizimi. Üretim üç düzeltme turuyla 28,5 dakika sürdü. Kaynak yazısı ve başlık ayrı ve okunur.

Son izleme bir kusur yazdı: 4. sahnede aynı fotoğraf bir uzak bir yakın planla iki kez görünüyor. Bu, yeterli görüntü bulunamayınca uygulanan bilinen davranış (005); onay ekranında yazıyor. Kod hatası sayılmadı.

Tipler temiz, birim 73/73. Yeni kod bulgusu yok.
