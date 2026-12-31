# 004 Video servisi ve Codex: QA + verify + complete

Durum: tamamlandı

## QA

Testler: `tests/e2e/codex.e2e.ts`, `tests/codex.test.ts`, güncellenen `qa.e2e.ts` ve `akis.e2e.ts`. Ekranlara 1360 ve 390 pikselde ayrıca bakıldı.

| Ekran | Öğe | Beklenen | Sonuç |
|---|---|---|---|
| Bağlantılar | "bağlı, ChatGPT Plus", "bağlı değil" | Gerçek durumu gösterir, hesap e-postası sayfaya yazılmaz | Geçti |
| Bağlantılar | 5 saatlik ve haftalık hak çubukları, yenilenme zamanı | Yüzde ve tarih görünür, telefonda taşmaz | Geçti (gerçek hesapla da bakıldı) |
| Bağlantılar | "Codex'e gir" | Giriş sayfası yeni sekmede açılır, giriş bitince durum kendiliğinden değişir | Geçti (taklit Codex) |
| Bağlantılar | "Codex'i dene" | Bağlıysa kalan hak, değilse ne yapılacağı yazar | Geçti |
| Bağlantılar | Giriş başlatılamadı, giriş geçersiz, ücretsiz plan | Her birinin nedeni ayrı yazar | Geçti |
| Bağlantılar | "Koruma sınırı (%)" | 5-100 kaydolur; boş, 4, 101 ve harf reddedilir | Geçti |
| Kanal | "Yapay zeka sahnesi" ve yanındaki "bekliyor" yazıları | Codex girişi veya OpenAI anahtarı yoksa söyler | Geçti |
| Kanal | "Görselleri üreten" | Codex, OpenAI API (ücretli) ve eklenen servisler seçilir | Geçti |
| Kanal | "En çok yapay zeka sahnesi" | 1-12 kaydolur; 0, 13 ve boş reddedilir | Geçti |
| Onay, video | "Öndeki nesne olmadan kuruldu", "görseli alınamadı", "Yapay zeka görseli kullanılmadı" | Video yine çıkar, neden yazar | Geçti |
| Üretim | Yarıda kesilme, değişiklik isteği | Biten görsel yeniden çizilmez | Geçti |
| Üretim | Ücretli servis | Codex seçiliyken OpenAI API'ye istek gitmez | Geçti |

## Verify

Kod `37d5c61` kaydında dondurulduktan sonra koşuldu (1 Ocak 2027, 02:39-02:46).

| Komut | Sonuç |
|---|---|
| `pnpm tipler` | Hatasız |
| `pnpm test` | 59/59 |
| `pnpm e2e` | 61/61, atlanan yok |

## Yapılmayan testler

- Panelden baştan sona gerçek bir Codex girişi: yalnız başlatılıp iptal edildi, bu bilgisayarda zaten giriş var.
- Hakkın gerçekten dolması: yalnız taklit yanıtla denendi.
- OpenAI API görselleri: anahtar yok, yalnız taklit yanıtla denendi.

## Complete

1 Ocak 2027'de 1.2.0 olarak tamamlandı. Sonraya kalanlar [BACKLOG.md](../../BACKLOG.md) içinde.
