# 004 Video servisi ve Codex: Review + triage

Durum: bitti (3. tur sıfır bulgu)

## Tur 1

| Test | Sonuç |
|---|---|
| Tip kontrolü, birim | Temiz, 58/58 |
| Yeni e2e (Codex) | 6/7; kalan test yanlış videoya bakıyordu |
| Gerçek üretim: Dünya Kupası isteği, Codex girişiyle | 8 dakika, 33 sn video, 4 yapay zeka sahnesi, kusur yok; 1 bulgu |
| Ekran görüntüsü: Bağlantılar (1360 px), Kanal ayarları (390 px) | 1 bulgu |

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 1 | Orta | Geçici Codex hatasında sahne hemen yazıya dönüyordu | `codex.ts` | Her görsel bir kez daha denenir | Giderildi, testi var |
| 2 | Orta | Codex dışındaki görsel servislerinde öndeki nesne kayboluyordu | `produce.ts` | Nesne aynı görselin tarifine eklenir | Giderildi |
| 3 | Orta | Açılışta öndeki nesne büyük yazının altında kalıyordu | `Living.tsx` | İlk sahnede nesne küçülür ve aşağı iner | Giderildi |
| 4 | Orta | Başlığı olan sahnede nesne büyüyünce başlığa değiyordu (gerçek videoda dünya ve top) | `Living.tsx` | Başlıklı sahnede nesne küçülür, yükselme azalır | Giderildi, aynı çizimlerle yeniden kurulup bakıldı |
| 5 | Düşük | "Dönme" hareketi dünya küresini yan yatırıyordu | `script.ts` | Dönme yalnız yuvarlanan şeylere | Kural senariste yazıldı |
| 6 | Düşük | Panel her yenilendiğinde Codex yeniden açılıyordu | `codex.ts` | Durum 1 dakika saklanır | Giderildi |
| 7 | Düşük | Kalan hak çubukları yazıya yapışıktı | `globals.css` | Boşluk eklendi | Giderildi, 1360 ve 390 pikselde bakıldı |
| 8 | Düşük | "Değişiklik" testi yeni video oluşmadan geçiyordu | `codex.e2e.ts` | Yeni dosya beklenir | Giderildi |
| 9 | Düşük | Hak testi onay listesindeki ilk videoya bakıyordu | `codex.e2e.ts` | Test kendi videosunu açar | Giderildi |

Gerçek üretimde Codex'in 5 saatlik hakkı %6'dan %13'e, haftalık hakkı %6'dan %7'ye çıktı. Sayı, son izlemeden sonraki düzeltmeden önce çizilen görselleri de içerir.

Karşılanmayan şartlar (neon yeşil sayılar, 3D grafik, müzik, ses efektleri, FIFA kaynak yazısı, sahne zamanları) bu sürümün kapsamı dışında, backlogda.

## Tur 2

| Test | Sonuç |
|---|---|
| Tip kontrolü, birim | Temiz, 59/59 |
| E2e ve QA'nın tamamı | 55/61. Kalan 6'nın 2'si, 9. test işçiyi yeniden açamadan durduğu için zincirleme kaldı |
| Etkilenen dört takım, düzeltmeden sonra | 39/39 |
| Kod ve test incelemesi | 1 bulgu |

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 10 | Yüksek | Biten görseller ancak bütün çizimler tamamlanınca saklanıyordu; üretim kesilirse hepsi yeniden çizilip Codex hakkı boşa gidiyordu (plan 9). Testi de bunu yakalamıyordu | `codex.ts`, `produce.ts`, `codex.e2e.ts` | Her görsel bittiği anda saklanır, test kesilme anındaki dosyaları izler | Giderildi, 7/7 |
| 11 | Düşük | İki test, adı değişen düğmeyi ve alanı arıyordu ("Dene", "Yapay zeka görseli") | `akis.e2e.ts`, `qa.e2e.ts` | Yeni adlar | Giderildi |
| 12 | Düşük | "Yarım kalan" testi yandaki takımın tarayıcısını kendininki sanıyordu | `akis.e2e.ts` | Yalnız kendi işçisinin süreçlerine bakar | Giderildi |
| 13 | Düşük | Bildirim testi, bildirim yazılmadan bakıyordu | `denetim.e2e.ts` | Bildirim beklenir | Giderildi |

## Tur 3

| Test | Sonuç |
|---|---|
| Tip kontrolü, birim | Temiz, 59/59 |
| E2e ve QA'nın tamamı (02:33-02:39) | 61/61, atlanan yok |
| 1.1.1 veritabanının kopyasında yükseltme | 4 video ve 2 konu duruyor, kanal Codex'e geçti; sonradan OpenAI seçilince seçim korundu |

Bulgu yok.
