# 006 Pixabay ile gerçek görüntü: Analiz

Durum: bitti (1 Ocak 2027)

## Fikir
Kullanıcı Pixabay anahtarını verdi ve kullanılmasını istedi. Pexels şu an yeni anahtar vermiyor ("New API key issuance is currently paused"). Anahtar gerçek aramayla doğrulanıp `.env` dosyasına kaydedildi.

## Gerçek deneme (v1.3.0, ayrı veri kopyası)
6 genel sahne istendi. Arama her birinde 19-20 video ve 20 fotoğraf buldu, ama yalnız 3 sahne doldu; üç futbol sahnesi de boş kaldı.

| Bulgu | Neden |
|---|---|
| Futbol sahneleri boş | Her kaynaktan yalnız ilk 4 aday Claude'a gösteriliyor. İlk 4'te haber jeneriği ve çizim vardı; iyi görüntüler 5-10. sıradaydı. Sınır, Pexels de varken seçilmişti |
| Kupa 3D çizim çıktı | Seçim kuralı gerçek çekimi çizime tercih etmiyor |
| Yatay video bulanıklaşabilir | 1920x1080 kopya seçiliyor ve dikey ekrana 1,8 kat büyütülüyor; 2560x1440 kopya çoğunda var |
| Yapay zeka görselleri karışıyor | Pixabay bunu `isAiGenerated` ile bildiriyor, kod bakmıyor |
| "football" araması Amerikan futbolu getiriyor | Fotoğraflarda yaygın; "soccer" doğru sonuç veriyor |

Düzeltmenin taslağı ayrı kopyada denendi: 6 sahnenin 6'sı gerçek görüntüyle doldu (4 video, 2 fotoğraf). Süre 14 saniyeden 29 saniyeye çıktı.

## Projeye etkisi
`src/providers/stock.ts`, `src/providers/photos.ts`, `src/pipeline/script.ts` ve Bağlantılar sayfasındaki açıklama. Veritabanı değişmez.

## Sorular ve kararlar
| Soru | Karar | Tarih |
|---|---|---|
| Pixabay kullanılsın mı? | Evet; Pexels şimdilik anahtar vermiyor | 1 Ocak 2027 |

## Kapsam dışı
Pexels anahtarı: verilmeye başlanınca girilecek (backlog).
