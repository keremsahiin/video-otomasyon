# 006 Pixabay ile gerçek görüntü: Build

Durum: bitti (1 Ocak 2027)

| Madde | Yapılan | Dosya |
|---|---|---|
| 1 | Genel sahnede Pixabay'den 10 video, toplam 14 aday | `src/providers/photos.ts` |
| 2 | `isAiGenerated` elenir; seçim kuralı gerçek çekimi öne alır, reklam panosu rahat okunan kareyi sona bırakır | `src/providers/stock.ts`, `photos.ts` |
| 3 | 60 MB altındaki en küçük 1440+ satırlık kopya, yoksa önceki kural | `src/providers/stock.ts` |
| 4 | Futbol için "soccer" araması | `src/pipeline/script.ts` |
| 5 | Bağlantılar açıklaması | `app/baglantilar/page.tsx`, `README.md` |

## Planda olmayan iki küçük ek
- Wikimedia video araması stok fotoğraftan sonraya alındı: çoğu zaman meşgul olduğu için, yeterli aday varken beklenmiyor.
- Claude'a bir seferde gösterilen sahne sayısı 6'dan 5'e indi: aday artınca bir istekte en çok 70 önizleme olur, 100 görsel sınırı aşılmaz.

## Review'dan dönen iş
Son sahnedeki kaynak yazısı ile alttaki başlık çakışıyordu. Başlık, açılış yazısı ve liste alanı artık kaynak yazısının yüksekliğine göre yukarıda biter (`src/core/wrap.ts`, `remotion/Short.tsx`).
