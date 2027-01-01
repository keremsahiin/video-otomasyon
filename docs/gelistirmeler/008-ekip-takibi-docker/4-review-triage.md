# 008 Ekip takibi ve Docker: Review + triage

Durum: bitti (1 Ocak 2027), son tur bulgusuz

## Tur 1
### Bulgular
| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 1 | Orta | Durdurma isteği, üretim başka bir hatayla düşerken gelirse kaybolabiliyor; video durmak yerine yeniden deneniyor | `trace.ts` | Düzelt | Hata çıkınca isteğe bir kez daha bakılır; birim testi |
| 2 | Orta | Ekip kapatıldıktan sonra açık kalan sekmeden yazılan not kabul ediliyor ama hiç uygulanmıyor | `crew.ts` | Düzelt | Nedeniyle reddedilir; birim ve QA testi |
| 3 | Düşük | Eksi veya kesirli sahne numarası kaydedilebiliyor | `crew.ts` | Düzelt | Reddedilir |
| 4 | Orta | Gerçek denemede not "Uygulandı" göründü, oysa denetçi karşılanmadığını yazmıştı | `crew.ts`, `crew.tsx` | Düzelt | Not önce "İletildi" görünür; son izlemeden sonra "Uygulandı", "Eksik kaldı" (nedeniyle) veya "Emin olunamadı" |
| 5 | Düşük | Kurgucu "bu sahnede kesme olmasın" isteğini yapamıyor; en yavaş hız 4 saniyede bir kesiyor | `timing.ts` | Backlog | Plan dışı; 007'den beri böyle |
| 6 | Düşük | e2e `akis` 5, bildirimi yardımcı gelmeden arıyordu; 6 ve 7 ona bağlı kaldı | `akis.e2e.ts` | Düzelt | Test bekler, 12/12 |
| 7 | Düşük | e2e `ekip` 1 ve 2 son tam koşuda kaldı: sahte metin 7,6 saniyede okunuyor, okuma her seferinde biraz değiştiği için bazen 7,5 saniyelik alt sınırın altına düşüp ek düzeltme başlatıyor | `mock.mjs` | Düzelt | Sahte metin uzatıldı; ürün kodu doğru, değişmedi |

### Gerçek deneme
Ayrı Docker projesinde, gerçek verinin kopyasıyla, gerçek Claude, Codex ve Pixabay ile bir video üretildi. Sosyal medya anahtarı yoktu, hiçbir şey paylaşılmadı.

| Ölçü | Sonuç |
|---|---|
| Veri taşıma | 6 video eksiksiz geldi, bütünlük denetimi temiz |
| Üretim | 14,2 dakika, 20,0 saniyelik video (istenen 20), 4 taslak; plan onayı ve durdurma dahil, testlerle aynı anda |
| Claude çağrısı | 48, hepsi geçmişte |
| Kurgu | 25, 14 ve 16 saniye |
| En yüksek bellek | İşçi 3,6 GB (Docker'a ayrılan 7,75 GB) |
| Plan onayı | 11 iş sonra durdu, bildirim geldi, panelden onaylandı |
| Durdurma | Seslendirme sırasında 1 saniyede durdu, arkada süreç kalmadı; sürdürünce seslendirmeden devam etti |
| Not | Kurgucuya gitti, kurgucu planını değiştirdi, denetçiler karşılanmadığını buldu (bulgu 4 ve 5) |
| Uyanık tutma | `pmset` çıktısında göründü, yardımcı kapanınca kalktı |

Başlatma dosyası ve yardımcının kurulumu ayrı proje adı ve kapıyla denendi: 5 saniyede açıldı, `.env` taşındı, yardımcı `launchd` altında çalıştı ve `kaldir` ile iz bırakmadan silindi. README'deki yedekten dönme adımları boş bir projede denendi, eski veri geri geldi.

## Tur 2
Düzeltmeler yeniden okundu, ekip ekranlarının tamamı yeni `qa-ekip` testiyle denendi, toplantı sırasında durdurma için e2e eklendi. Bulgu: yok.
