# 002 Konular ve video kalitesi: Build

Durum: bitti

## Yapılanlar

| Plan maddesi | Sonuç | Dosyalar |
|---|---|---|
| K1 Konu | Bitti | `src/core/db.ts`, `app/konu/`, `app/topic-form.tsx` |
| K2 Seri, K3 Devam bölümü | Bitti | `src/pipeline/plan.ts`, `app/actions-topics.ts`, `app/seri/[id]/` |
| K4 Etiketler | Bitti | `src/core/db.ts`, `app/review.tsx`, `app/videolar/` |
| K5 Konular arası sıra | Bitti | `src/worker/index.ts` |
| A1-A7 Arayüz | Bitti | `app/layout.tsx`, `app/parts.tsx`, `app/client.tsx`, `app/globals.css`, sayfalar |
| V1 Telifsiz fotoğraf | Bitti | `src/providers/photos.ts`, `src/core/net.ts` |
| V2 Harita ve rota | Bitti | `src/providers/map.ts` |
| V3 Zaman çizelgesi, geçişler; V4 Üç tasarım | Bitti | `remotion/Short.tsx`, `remotion/look.ts` |
| V5 İstek takibi ve son izleme | Bitti | `src/pipeline/watch.ts`, `src/pipeline/produce.ts` |
| V6 İstanbul karşılaştırması | Bitti | Sonuç aşağıda |
| S1 Sürüm kuralı | Bitti | `CHANGELOG.md`, `.claude/skills/kerem/SKILL.md`, `app/layout.tsx` |

## Plandan sapmalar

- **Yer konumu:** Plandaki koordinat kaynağı OpenStreetMap Nominatim yerine Wikipedia ve Wikidata oldu. Nominatim'in kullanım kuralları bu tür otomatik araçlara izin vermiyor. Kullanıcı açısından sonuç aynı.
- **Otomatik düzeltme sınırı:** Son izlemede eksiği kalan veya hiç izlenemeyen video, otomatik paylaşım açık olsa bile onaya kalır.

## Yapım sırasında çıkan olay

Bir deneme betiği, ayrı veri klasörü verilmeden çalıştırıldığı için 1.1.0 veritabanı taşıması kullanıcının asıl veritabanında erken çalıştı. Taşıma yalnız ekleme yapar ve önce kopya alır (`data/yedek/surum-1.0.0-oncesi-1.1.0.db`). Bütün video, paylaşım, yorum, kayıt ve ayarlar kopyayla karşılaştırıldı, fark çıkmadı; açık olan 1.0.0 paneli çalışmayı sürdürdü. Eski sürüm açıkken eklenebilecek konusuz kayıtlar için açılışta kendini düzelten adım eklendi.

## V6: İstanbul isteği yeniden üretildi

Aynı istek, asıl verinin kopyası üzerinde gerçek Claude ve gerçek kaynaklarla çalıştırıldı.

| | 1.0.0 | 1.1.0 |
|---|---|---|
| Video sayısı | İstenen iki videodan biri | İkisi de, aynı seride |
| Fotoğraf | Yok | Gerçek yer fotoğrafları, fotoğrafçı adıyla |
| Harita | Yok | Numaralı duraklar, çizilen rota, yürüyüş mesafesi |
| İstek takibi | Yok | Anadolu yakası: 1 şart eksik, onay ekranında yazıyor. Avrupa yakası: bir değişiklik isteğinden sonra 6 şartın 6'sı tamam |

Anadolu yakası videosunun iki sahnesi fotoğrafsız kaldı. Fethi Paşa Korusu'nun açık lisanslı fotoğrafı bulunamadı, Openverse'ün günlük arama hakkı da testlerde dolmuştu.
