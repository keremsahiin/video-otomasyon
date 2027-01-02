# Geliştirme belgeleri

Her geliştirme beş aşamadan geçer: analiz → plan → build → review + triage → QA + verify + complete. Kuralları [CLAUDE.md](../CLAUDE.md) içinde.

## Geliştirmeler

| No | Geliştirme | Analiz | Plan | Build | Review + triage | QA + verify | Durum |
|---|---|---|---|---|---|---|---|
| [001](gelistirmeler/001-ilk-surum/) | İlk sürüm | Bitti | Bitti, onaylandı | Bitti | Bitti | Bitti | Tamamlandı, 31 Aralık 2026 |
| [002](gelistirmeler/002-konular-ve-kalite/) | Konular, arayüz ve video kalitesi | Bitti | Bitti, onaylandı | Bitti | Bitti | Bitti | Tamamlandı, 31 Aralık 2026, v1.1.0 |
| [003](gelistirmeler/003-sinirsiz-prompt/) | Sınırsız prompt, hazır metin ve süre | Bitti | Bitti, onaylandı | Bitti | Bitti | Bitti | Tamamlandı, 1 Ocak 2027, v1.1.1 |
| [004](gelistirmeler/004-video-servisi-codex/) | Video üreten servis ve Codex girişi | Bitti | Bitti, onaylandı | Bitti | Bitti | Bitti | Tamamlandı, 1 Ocak 2027, v1.2.0 |
| [005](gelistirmeler/005-sartlar-ve-gercek-goruntu/) | Şartların karşılanması ve gerçek görüntü | Bitti | Bitti, onaylandı | Bitti | Bitti | Bitti | Tamamlandı, 1 Ocak 2027, v1.3.0 |
| [006](gelistirmeler/006-pixabay-gercek/) | Pixabay ile gerçek görüntü | Bitti | Bitti, onaylandı | Bitti | Bitti | Bitti | Tamamlandı, 1 Ocak 2027, v1.3.1 |
| [007](gelistirmeler/007-agent-ekibi/) | Agent ekibi | Bitti | Bitti, onaylandı | Bitti | Bitti | Bitti | Tamamlandı, 1 Ocak 2027, v1.4.0 |
| [008](gelistirmeler/008-ekip-takibi-docker/) | Ekip takibi ve Docker | Bitti | Bitti, onaylandı | Bitti | Bitti | Bitti | Tamamlandı, 1 Ocak 2027, v1.5.0 |
| [009](gelistirmeler/009-es-zamanli-ekip/) | Eş zamanlı ekip | Bitti | Bitti, onaylandı | Bitti | Bitti | Bitti | Tamamlandı, 2 Ocak 2027, v1.6.0 |

## Klasör düzeni

```
docs/
├── README.md            bu sayfa: geliştirmelerin listesi ve durumu
├── KARARLAR.md          projenin geneli için alınan kararlar
├── BACKLOG.md           sonraya bırakılan işler
├── sablon/              yeni geliştirme için boş aşama dosyaları
└── gelistirmeler/
    └── 001-ilk-surum/
        ├── 1-analiz.md
        ├── 2-plan.md
        ├── 3-build.md
        ├── 4-review-triage.md
        └── 5-qa-verify-complete.md
```
