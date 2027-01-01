# 3. Build

**Durum:** sürüyor

## Yapılanlar

| Plan | Yapılan | Dosya |
|---|---|---|
| 1 | Pexels, Pixabay ve Wikimedia video/fotoğraf araması; adaylara Claude bakar, en çok 3 tercih sıralar, inmeyen adayın yerine sıradaki geçer | `src/providers/stock.ts`, `src/providers/photos.ts` |
| 2, 3 | Her sahnenin arkasında gerçek görüntü; uzun sahnede 2-3 saniyede bir değişir. Bulunamazsa Codex çizer, o da olmazsa düz zemin ve not | `src/pipeline/footage.ts` |
| 4 | Karartılmış görüntü üstünde grafikler, 4 değere kadar 3D sütun, ekrandaki sayılarda sayaç | `remotion/Short.tsx`, `src/core/count.ts` |
| 5 | Zemin, vurgu, sayı ve yazı rengi istekten okunur | `src/pipeline/plan.ts`, `remotion/look.ts` |
| 6 | Dört havada özgün müzik, whoosh, bass, açılış vuruşu; konuşurken müzik kısılır | `python/muzik.py`, `src/pipeline/render.ts` |
| 7 | Son sahnede veri kaynağı yazısı | `remotion/Short.tsx` |
| 8 | Ses başı ve sonundaki boşluk kırpılır; görüntü istenen saniyede değişir, toplam süre tam tutar | `python/ses.py`, `src/core/timing.ts` |
| 9 | Yapılamayacak istekler baştan ayrılır, seri ve onay sayfasında nedeniyle görünür | `src/pipeline/plan.ts`, `app/parts.tsx` |
| 10 | Süre, boyut, kare hızı, kesme saniyeleri, müzik, efekt ve renk ölçüm olarak son izlemeye verilir; kanıtsız şart artık karşılanmış sayılmaz | `src/pipeline/watch.ts`, `src/pipeline/quality.ts` |
| 11 | En çok 3 düzeltme turu; en az kusurlu hâl saklanır, sonraki tur ondan başlar | `src/pipeline/produce.ts` |

## Ölçümler

- Boşluksuz konuşma hızı: saniyede 2,2 kelime (1. videoda 81 kelime 34,5 sn, 2. videoda 112 kelime 51,4 sn). Eski değer 2,05 idi.

## Plandan sapma

Yok.
