# 004 Video servisi ve Codex: Build

Durum: bitti

## Yapılanlar

| Plan maddesi | Sonuç | Dosyalar |
|---|---|---|
| 1 Codex bağlantısı | Bitti. `codex app-server` ile konuşur, kayıtları `data/codex` altında | `src/providers/codex.ts`, `package.json` |
| 2 Bağlantılar'da Codex | Bitti | `app/baglantilar/codex.tsx`, `app/api/codex/route.ts`, `app/actions.ts` |
| 3 Görseli çizen seçimi | Bitti. Eski kanallar bir kez Codex'e geçer, sonraki seçim korunur | `app/kanal/page.tsx`, `src/core/db.ts` |
| 4 Katmanlı sahne | Bitti | `src/providers/layers.ts`, `src/pipeline/produce.ts` |
| 5 Hareket | Bitti: 5 kamera, 6 nesne hareketi, 5 ortam | `remotion/Living.tsx`, `remotion/Short.tsx`, `src/pipeline/render.ts` |
| 6 Senarist | Bitti | `src/pipeline/script.ts` |
| 7 Sahne sınırı | Bitti, varsayılan 6 | `src/pipeline/script.ts`, `src/pipeline/produce.ts` |
| 8 Hak koruması | Bitti, varsayılan %80 | `src/providers/codex.ts`, `src/pipeline/produce.ts` |
| 9 Yeniden çizmeme | Bitti | `src/pipeline/produce.ts` |
| 10 Güvenlik | Bitti | `src/providers/codex.ts` |
| 11 Yapay zeka bilgisi | Değişiklik gerekmedi: `aiImages` Codex sahnelerinde de işaretleniyor, testi var | |
| 12 Gerçek deneme | 4. aşamada | |

## Ekler

- Kullanıcının kendi Codex eklentileri, MCP sunucuları ve bildirim komutu video üretirken kapatılır. Denemede bir MCP sunucusunun açıldığı görülünce eklendi.
- Codex API anahtarıyla açılmışsa kullanılmaz; o kullanım ücretlidir.
- Geçici hatada her görsel bir kez daha denenir.
