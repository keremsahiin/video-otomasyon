# 007 Agent ekibi: Build

Durum: bitti (1 Ocak 2027)

## Yapılanlar
| Plan maddesi | Sonuç | Dosyalar |
|---|---|---|
| 1. Ekip ve toplantı | Sekiz görev tanımı, toplantı ve ortak yapım planı. Aynı anda en çok 4 Claude oturumu; sınır bütün çağrılarda geçerli | `src/pipeline/team.ts`, `src/providers/claude.ts` |
| 2. Taslak döngüsü | Kağıt taslak, en az 2 kurgu, gerekirse üçüncüsü. Her adım kaydedilir | `team.ts`, `produce.ts` |
| 3. İnceleme ve görev dağıtımı | Yorumun sahnesi, sahibi ve düzeltmesi var; iki denetçinin kararı birleşir | `team.ts`, `watch.ts` |
| 4. Fotoğrafçı ve videocu | Ayrı arama, 1-5 uygunluk puanı, bir kez yeniden arama | `photos.ts`, `footage.ts` |
| 5. Seslendirme yönetmeni | On ses, sahne başına hız ve okunuş, üç okumadan en iyisi | `voice.ts`, `python/ses.py`, `team.ts` |
| 6. Kurgucu | Beş geçiş, üç çekim hızı, sütun veya çubuk, müzik havası | `team.ts`, `remotion/Short.tsx`, `timing.ts` |
| 7. "Şunu değiştir" | İstek işin sahiplerine dağıtılır | `team.ts` |
| 8. Ayar | Kanal ayarlarında "Tam ekip çalışsın" | `app/kanal/page.tsx`, `app/actions.ts` |
| 9. Panel | Taslak numarası ve "Ekip çalışması" bölümü | `app/parts.tsx`, `app/review.tsx` |
| 10. Veritabanı | `videos.team`, `channels.team` | `src/core/db.ts` |
| 12. Gerçek deneme | İki video üretildi; sonuçlar 4. aşama dosyasında | - |
| 11. Testler | `ekip.test.ts`, `ekip.e2e.ts`, `ekip-tur.e2e.ts`; öteki e2e testleri kısa yolu sınar | `tests/` |

## Plandan sapmalar
Davranışta sapma yok. Uygulama ayrıntıları:
- Ekipten önce yapılmış bir videoda değişiklik istenirse, istenmeyen ses ve geçişler olduğu gibi kalır.
- İzlenemeyen kurgu kusursuz sayılmaz; izlenmiş olan tercih edilir.
- Üç boyutlu grafikte 5 sütun olunca isimler okunacak kadar büyütüldü.
