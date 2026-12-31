# Video Otomasyon

Bir prompttan Türkçe dikey videolar üretir, onayınıza sunar, YouTube, Instagram ve X'te paylaşır, istatistikleri toplar. Tamamı bu bilgisayarda çalışır.

## Başlatma

`Baslat.command` dosyasına çift tıklayın. Panel http://127.0.0.1:4300 adresinde açılır. Durdurmak için açılan Terminal penceresini kapatın.

Terminalden: `pnpm basla`

## İlk kurulum

1. **Bağlantılar:** Claude setup token'ı ve OpenAI anahtarını girin. Stok görüntü için ücretsiz Pexels anahtarı ekleyin.
2. **Kanal ayarları:** Promptu, süreyi, günlük sayıyı ve sesi belirleyin.
3. **Ana sayfa:** "Video üret" ile deneyin. Kaliteyi beğenince "Günlük üretim"i açın.
4. Hesapları açınca Bağlantılar'dan ekleyin. Bağlı olmayan platformlar Takvim'de elle paylaşım için hazır bekler.

## Panel

| Ekran | İş |
|---|---|
| Ana sayfa | Günün özeti, video üretme, günlük üretim ve otomatik paylaşım anahtarları, izlenme grafiği |
| Onay kuyruğu | Videoyu izleme, metni düzenleme, onaylama, reddetme, "şunu değiştir" |
| Videolar | Tüm arşiv |
| Takvim | Planlanan paylaşımlar, saat değiştirme, iptal, TikTok için indirme ve metin kopyalama |
| Paylaşımlar | Yayınlanan gönderiler, linkler, platform toplamları |
| Yorumlar | Bağlı hesaplardan gelen yorumlar |
| Kanal ayarları | Prompt, süre, tarz, ses, günlük sayı, yayın saatleri, yeni kanal |
| Bağlantılar | Anahtarlar, sosyal medya hesapları, başka yapay zeka servisleri |
| Sistem | Bildirim, Mac açılınca başlama, temizlik, yedek, modeller |

## İşleyiş

konu → araştırma ve senaryo → doğruluk kontrolü → ses → görseller → kurgu → kalite kontrol → onay → paylaşım → istatistik

- Anahtarı girilmemiş görsel tarzı kullanılmaz; hareketli yazı ve grafik her zaman çalışır.
- Üretim yarıda kalırsa kaldığı yerden sürer. "Şunu değiştir" yalnızca değişen sahnelerin sesini ve görselini yeniler.
- Otomatik paylaşım açıkken bile kontrolde sorun çıkan video onay bekler.
- Claude sınırı dolar veya internet kesilirse video beklemeye alınır, 30 dakika sonra yeniden denenir.
- Bilgisayar kapalıyken saati 2 saatten fazla geçen paylaşımlar takvimdeki boş saatlere taşınır.
- Sonucu belirsiz kalan paylaşım kendiliğinden tekrarlanmaz; aynı video iki kez çıkmasın diye size sorulur.

## Komutlar

| Komut | İş |
|---|---|
| `pnpm video "konu"` | Tek video üretir (konu boşsa sistem seçer) |
| `pnpm test` | Birim ve akış testleri |
| `pnpm e2e` | Uçtan uca testler ve QA (yaklaşık 3 dakika, Chrome gerekir) |
| `pnpm tipler` | Tip kontrolü |

## Klasörler

- `src/pipeline` üretim adımları, `src/providers` yapay zeka servisleri, `src/publish` platformlar, `src/worker` zamanlama
- `remotion` video tasarımı, `python/ses.py` yerel ses, `app` panel
- `data` veritabanı, videolar, modeller, müzik, günlük yedekler

## Yedekten dönmek

Yedekler `data/yedek` klasöründedir. Otomasyonu kapatın, `data` içindeki `otomasyon.db`, `otomasyon.db-wal` ve `otomasyon.db-shm` dosyalarını başka bir yere taşıyın, seçtiğiniz yedeği `data/otomasyon.db` adıyla kopyalayın ve yeniden başlatın. Videolar ve anahtarlar yedeğe girmez.

## Yeni servis eklemek

OpenAI uyumlu servisler koda dokunmadan Bağlantılar sayfasından eklenir. Uyumlu olmayanlar için: görsel servisleri `src/providers/visuals.ts`, sesler `src/providers/voice.ts` içindedir. Aynı girdi ve çıktıyla yeni bir fonksiyon yazıp seçim noktasına eklemek yeterlidir.

## Lisans notları

- Yerel ses: Supertonic 3 (OpenRAIL-M). Lisans, içeriğin makine üretimi olduğunun belirtilmesini ister; açıklamalara bu not otomatik eklenir.
- Remotion bireyler ve en çok 3 çalışanlı şirketler için ücretsizdir.

## Geliştirme belgeleri

Kararlar, aşamalar ve backlog: [docs/README.md](docs/README.md)
