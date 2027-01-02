# 009 Eş zamanlı ekip: Build

Durum: bitti

## Yapılanlar
| Plan maddesi | Sonuç | Dosyalar |
|---|---|---|
| 1. İki video birlikte | İşçide iki üretim şeridi; aynı serinin bölümleri ve konu seçimi sıraya girer | `src/worker/index.ts`, `src/core/db.ts`, `produce.ts` |
| 2. Ağır işler sırayla | Seslendirme ile kurgu tek kapıdan, Codex çizimleri kendi kapısından geçer; bekleyen iş panelde görünür | `src/core/gate.ts`, `trace.ts`, `codex.ts` |
| 3. 8 Claude oturumu | İş kapısı 8, birinin beklediği kısa cevapların (arkadaşa cevap, sohbet, yeni isteğin planı) kapısı 4 | `src/providers/claude.ts` |
| 4. Paylaşılan hazırlık | Yedi iş birlikte yürür, sonucu `team.prep` içinde saklanır ve metin yazarına gider | `team.ts`, `script.ts`, `photos.ts` |
| 5. Ses ve görüntü birlikte | Görseller metinden hesaplanan süreyle hazırlanır, ses bitince yerleştirilir | `produce.ts`, `footage.ts` |
| 6. Erken başlama | Metin düzeltilirken yorum almayan sahneler okunur, görüntüleri aranır | `produce.ts`, `team.ts` |
| 7. Yarım iş kalmaz | `together` bütün işleri bekler, sonra en öncelikli hatayı bildirir | `trace.ts` |
| 8. Toplantıda yanıt | İkinci tur; yanıtlar sohbete ve plana girer | `team.ts` |
| 9. İş ortasında soru | `sor` aracı, iş başına iki soru, cevaplayan soramaz | `claude.ts`, `team.ts` |
| 10. İtiraz ve uzlaşma | Vazgeçme, ısrar, orta yol; sonuç yorumun yanında yazar | `team.ts`, `app/parts.tsx` |
| 11. Ad ve kişilik | On agent'ın adı ve üslubu; kart, sohbet, yorum, not ve geçmişte görünür | `src/core/people.ts`, `app/` |
| 12. Ekip sohbeti | Videonun ekip sayfasında akan konuşma; `/ekip` iki videoyu birden gösterir | `app/chat.tsx`, `app/ekip` |
| 13. Sohbete katılma | Cevabı işçi yazdırır; üretimde iş hemen eklenir, hazır videoda düğme çıkar | `src/core/chat.ts`, `src/pipeline/chat.ts` |
| 14. Deneyim | Onay veya ret sonrası agent başına en çok bir ders, kanalda en çok on | `src/core/chat.ts`, `src/pipeline/chat.ts` |
| 15. Testler | Birim: `birlikte`; tarayıcı: `birlikte`, `sohbet`; öteki testler yeni düzene uyarlandı | `tests/` |
| 16, 17. Deneme, belgeler, sürüm | 4. ve 5. aşamada | |

## Plandan sapmalar
Yok.

## Test ortamı notu
2 Ocak 2027'de bu Mac'te Remotion'un kendi tarayıcısı (chrome-headless-shell 159) ayrı GPU süreciyle kare üretmedi, kurgu 28 saniye sonra hata verdi. Kök neden bulunamadı. Ürün kodu değiştirilmedi: yalnız bu çalışma ağacındaki `node_modules` kopyası `--in-process-gpu` ile açılıyor. Docker'daki kurgu Linux'ta ayrı bir tarayıcı kullanır, `pnpm docker-testi` ile ayrıca denenecek.
