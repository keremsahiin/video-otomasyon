# 001 İlk sürüm: Plan

Son güncelleme: 31 Aralık 2026

## Kararlar

| Konu | Karar |
|---|---|
| Çalışma yeri | Sadece bu bilgisayar |
| Kanal | Tek kanalla başlanır, altyapı çok kanallıdır |
| İçerik | Konu promptla belirlenir, sistem tek bir konuya bağlı değildir |
| Dil | Türkçe |
| Süre | Kanal ayarından (30 sn, 60 sn veya karışık), dikey 9:16 |
| Tarz | A) hareketli yazı/grafik, B) stok görüntü, C) yapay zeka görseli. Prompta göre karışık |
| Onay | Onayla, reddet veya "şunu değiştir" ile yeniden ürettir |
| Otomatik paylaşım | Açılıp kapanan anahtar, başlangıçta kapalı |
| Günlük sayı | Ayarlanabilir, hedef 8-10 |
| Paylaşım | YouTube, Instagram ve X API ile; TikTok elle |
| Servisler | Değiştirilebilir. Metin: Claude (setup token). Görsel: OpenAI |
| Seslendirme | Şimdilik bu bilgisayarda (Supertonic 3, Türkçe). ElevenLabs bağlantısı yazıldı, kapalı |

## Üretim akışı

fikir → araştırma/veri → senaryo → ses → görseller → kurgu → kalite kontrol → onay → paylaşım → istatistik ve yorumlar

- Her adım kaydedilir. Hata olursa video baştan değil, kaldığı adımdan devam eder.
- Rakam ve iddialar kaynağıyla saklanır, onay ekranında görünür.
- Yapay zeka sesi ve görselleri için gereken açıklama ve etiketler paylaşımda eklenir.

## Teknik yapı

- **Panel ve sunucu:** TypeScript, Next.js
- **Veri:** SQLite; videolar diskte klasörlerde
- **Üretim:** Arka planda çalışan ayrı bir işçi süreç
- **Kurgu:** Remotion ve FFmpeg
- **Metin:** Claude Agent SDK, `CLAUDE_CODE_OAUTH_TOKEN` ile
- **Anahtarlar:** Yalnızca bu bilgisayarda saklanır, git'e girmez

## Servis notları

- OpenAI `tts-1`, `tts-1-hd` ve `gpt-4o-mini-tts` 6 Ocak 2027'de kapanıyor; bunlara bağlanılmayacak.
- OpenAI'ın önerdiği `gpt-realtime-2.1-mini` metni birebir okumayabilir; kullanılırsa ses metinle karşılaştırılır.
- `whisper-1` 26 Şubat 2027'de kapanıyor; altyazı zamanlaması buna dayanmayacak.
- Görselde `gpt-image-2.6` ailesi kullanılacak (`gpt-image-2` 10 Şubat 2027'de kapanıyor).

## Build sonrası durum (31 Aralık 2026)

1. **İlk video:** Çalışıyor. Hareketli grafik tarzı gerçek üretimle denendi; stok ve yapay zeka görseli anahtar girilince denenecek.
2. **Panel:** Çalışıyor.
3. **Günlük otomasyon:** Hazır, anahtarı kapalı.
4. **Paylaşım:** YouTube, Instagram ve X bağlantıları yazıldı, taklit yanıtlarla test edildi. Gerçek hesapla denenmedi.
5. **Takip:** İstatistik ve yorum toplama yazıldı, gerçek hesapla denenmedi.

## Sıradakiler

- Claude setup token, OpenAI ve Pexels anahtarlarını girmek; B ve C tarzından gerçek örnek üretmek
- Kanalın konusunu ve promptunu belirlemek
- Sosyal medya hesaplarını açıp bağlamak, her platformda ilk paylaşımı izleyerek denemek
- Müzik klasörüne kullanım hakkı olan parçalar koymak

## Plan review, 31 Aralık 2026

İlk istekler, kararlar, plan ve yazılan kod yan yana kondu.

### Artılar
- Üretim uçtan uca çalışıyor; bir video yaklaşık 3 dakika, günde 8-10 video için kapasite fazlasıyla yeterli.
- Yarıda kalan iş kaldığı yerden sürüyor, değişiklik isteği yalnız değişen sahnelerin sesini ve görselini yeniliyor.
- Sonucu belirsiz paylaşım kendiliğinden tekrarlanmıyor, aynı video iki kez çıkmıyor.
- Veri ve anahtarlar bu bilgisayarda; panel dışarıdan açılamıyor.
- Veritabanı birden çok kanalı destekliyor.

### Eksiler ve riskler
| No | Bulgu | Dayanak |
|---|---|---|
| E1 | "Paylaşımları, kanalları, linkleri tek yerde tutalım" isteği eksik: yayınlananların listesi ve platform bazında istatistik yok | Takvim yalnız yayınlanmamışları gösteriyor (`app/takvim/page.tsx:6`) |
| E2 | Onaylanan videonun planı iptal edilemiyor, saati değiştirilemiyor | `scheduled_at` yalnız onayda yazılıyor (`src/publish/schedule.ts:31`) |
| E3 | "Başka yapay zeka API'leri entegre edebileyim" isteği eksik: metin yalnız Claude, görsel yalnız OpenAI; panelden servis eklenemiyor | `src/pipeline/script.ts`, `src/pipeline/produce.ts:65` |
| E4 | Panelden yeni kanal açılamıyor; hesap anahtarları kanala değil sisteme ait | `src/core/db.ts:57`, `src/core/secrets.ts` |
| E5 | Video hazır olunca veya hata çıkınca haber verilmiyor; paneli açıp bakmak gerekiyor | Bildirim kodu yok |
| E6 | Mac yeniden başlayınca otomasyon kendiliğinden açılmıyor | Yalnız `Baslat.command` |
| E7 | Veritabanının yedeği alınmıyor | Yedek kodu yok |
| E8 | Eski ses, stok ve görsel dosyaları silinmiyor; disk zamanla dolar | Temizlik kodu yok |

Not: Review için 15 dakika ayrılmıştı; kod küçük olduğu için birkaç dakikada bitti.

### Plana yansıyan değişiklikler
| Madde | Yapılacak | Nasıl doğrulanır |
|---|---|---|
| P1 | Paylaşımlar ekranı: yayınlananlar, linkler, platform ve kanal bazında istatistik, link düzeltme | Yayınlanan gönderiler toplamlarla birlikte görünür, süzgeçler çalışır |
| P2 | Planı iptal etme ve saat değiştirme. Yayınlanmış veya sonucu belirsiz gönderi varsa yalnız bekleyenler iptal edilir | İptal edilen video onay kuyruğuna döner, yayınlanmış gönderi asla tekrarlanmaz |
| P3 | OpenAI uyumlu servis ekleme (adres, anahtar, model), kanal başına metin ve görsel servisi seçimi. Araştırma ve doğruluk kontrolü webe erişebilen Claude'da kalır, seçilen servis senaryoyu yazar | Taklit servisle uçtan uca üretim |
| P4 | Yeni kanal açma, kanal başına YouTube, Instagram ve X hesabı | İki kanal ayrı hesaplarla paylaşır |
| P5 | Mac bildirimi: onaya hazır video ve hatalar; kapatılabilir | Bildirim komutu doğru metinle çağrılır |
| P6 | Mac açılınca başlama ayarı; ikinci kez açılırsa çalışan panele gider | Ayar başlangıç dosyasını yazar ve siler |
| P7 | Günlük veritabanı yedeği, son 14 gün | Yedek açılıp okunur, eskiler silinir, anahtar içermez |
| P8 | 30 günü geçen yayınlanmış veya reddedilmiş videoların ara dosyalarını silme | Biten video durur, ara dosya silinir |

## Onay
Kullanıcı 31 Aralık 2026'da sekiz maddenin tamamını seçti ve planı complete'e kadar onayladı.
