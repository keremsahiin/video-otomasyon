# 003 Sınırsız prompt: QA + verify + complete

Durum: tamamlandı

## QA

Testler: `tests/e2e/uzun.e2e.ts`, `tests/uzun.test.ts`, güncellenen `qa.e2e.ts` ve `qa-konu.e2e.ts`.

| Ekran | Öğe | Beklenen | Sonuç |
|---|---|---|---|
| Ana sayfa, konu | "Ne üretelim?" kutusu | 100 bin karakter kesilmeden kaydolur, kutu ekranın yüzde 60'ına kadar büyür | Geçti |
| Seri, video | Devam bölümü kutuları | Sınır yok, uzun istek satır sonlarıyla birlikte saklanır | Geçti |
| Seri | "İsteğiniz", "Tamamını göster" ve "Kısalt" | Kısa görünür, tıklayınca tamamı açılır, sayfa taşmaz | Geçti |
| Onay | Şart listesi, "40 şart karşılandı" | Eksikler açık, karşılananlar toplu; tıklayınca hepsi görünür | Geçti |
| Onay | Süre uyarısı, eksik ekran yazısı uyarısı | Neyin tutmadığı ve ne yapılacağı yazar | Geçti |
| Onay | "Şunu değiştir": metne dokunmayan, bir sahneyi değiştiren, tamamını yazan istek | Hazır metin sırasıyla korunur, serbest kalır, yenilenir | Geçti |
| Seri | Hazır metin birebir okunamadı, metin Claude için çok uzun | Anlaşılır hata, üretim başlamaz | Geçti (ikincisi gerçek Claude ile 6,6 milyon karakterle denendi) |

## Verify

Kod `422b301` kaydında dondurulduktan sonra koşuldu (1 Ocak 2027, 01:29-01:35).

| Komut | Sonuç |
|---|---|
| `pnpm tipler` | Hatasız |
| `pnpm test` | 46/46 |
| `pnpm e2e` | 54/54, atlanan yok |

## Yapılmayan testler

- ElevenLabs sesinde hızlandırma yok; hazır metin süreye sığmazsa yalnız uyarı çıkar.
- Hızlandırılmış sesin kulağa nasıl geldiği: beğeni kullanıcıda.

## Complete

1 Ocak 2027'de 1.1.1 olarak tamamlandı. Sonraya kalanlar [BACKLOG.md](../../BACKLOG.md) içinde.
