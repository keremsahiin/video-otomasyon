# Video Otomasyon

Bir prompttan Türkçe dikey videolar üretir, onayınıza sunar, YouTube, Instagram ve X'te paylaşır, istatistikleri toplar. Tamamı bu bilgisayarda çalışır.

## Başlatma

`Baslat.command` dosyasına çift tıklayın. Panel http://127.0.0.1:4300 adresinde açılır. Durdurmak için açılan Terminal penceresini kapatın.

Terminalden: `pnpm basla`

## İlk kurulum

1. **Bağlantılar:** Claude setup token'ı girin ve Codex'in bağlı olduğuna bakın; değilse "Codex'e gir" ile ChatGPT hesabınızla girin. Stok görüntü için ücretsiz Pexels anahtarı ekleyin.
2. **Kanal ayarları:** Promptu, süreyi, günlük sayıyı ve sesi belirleyin.
3. **Konular:** Soldaki "Yeni konu" ile bir konu açın (ör. Tarih). Kendi promptu, rengi, tasarımı ve sesi olabilir.
4. **Konu sayfası:** "Ne üretelim?" kutusuna isteğinizi yazın. Kaliteyi beğenince "Günlük üretim"i açın.
5. Hesapları açınca Bağlantılar'dan ekleyin. Bağlı olmayan platformlar Takvim'de elle paylaşım için hazır bekler.

## Panel

| Ekran | İş |
|---|---|
| Ana sayfa | Yeni istek, üretimin hangi adımda olduğu, konu özetleri, günlük üretim ve otomatik paylaşım anahtarları, izlenme grafiği |
| Onay | Solda bekleyenler, sağda video. İsteğinizdeki şartların listesi, metin düzenleme, onaylama, reddetme, "şunu değiştir" |
| Konu | Konunun serileri, bölümleri ve ayarları |
| Seri | İstek, şartlar, bölümler, devam bölümü üretme, sıradaki bölümü çıkarma |
| Tüm videolar | Arama; konu, durum ve etiket süzgeci |
| Takvim | Planlanan paylaşımlar, saat değiştirme, iptal, TikTok için indirme ve metin kopyalama |
| Paylaşımlar | Yayınlanan gönderiler, linkler, platform toplamları |
| Yorumlar | Bağlı hesaplardan gelen yorumlar |
| Kanal ayarları | Prompt, süre, tarz, ses, günlük sayı, yayın saatleri, yeni kanal |
| Bağlantılar | Codex durumu ve kalan hak, anahtarlar, sosyal medya hesapları, başka yapay zeka servisleri |
| Sistem | Bildirim, Mac açılınca başlama, temizlik, yedek, modeller |

## İşleyiş

istek → bölümlere ayırma → araştırma ve senaryo → doğruluk kontrolü → ses → fotoğraf, harita ve görseller → kurgu → son izleme → onay → paylaşım → istatistik

- Bir istek birden çok video istiyorsa bölümlere ayrılır ve hepsi aynı seride durur. Devam bölümü öncekileri bilir, tekrar etmez.
- Günlük üretim, bu ayarı açık olan konular arasında sırayla döner.
- Claude bitmiş videonun karelerine bakar, isteğinizle karşılaştırır. Eksik bulursa bir kez düzeltir; kalanı onay ekranında gösterir.
- Yapay zeka sahnelerini Codex çizer, ChatGPT üyeliğinizin Codex hakkından düşer. Arka plan ve öndeki nesne ayrı çizilir; hareket bu bilgisayarda kurulur.
- Codex hakkının %80'i dolunca (Bağlantılar'dan değişir) videolar Codex'siz üretilir. Ücretli bir servise kendiliğinden geçilmez.
- Arşiv fotoğrafları ve haritalar anahtar istemez. Anahtarı girilmemiş görsel tarzı kullanılmaz.
- Üretim yarıda kalırsa kaldığı yerden sürer. "Şunu değiştir" yalnızca değişen sahnelerin sesini ve görselini yeniler.
- Otomatik paylaşım açıkken bile kontrolde sorun çıkan video onay bekler.
- Claude sınırı dolar veya internet kesilirse video beklemeye alınır, 30 dakika sonra yeniden denenir.
- Bilgisayar kapalıyken saati 2 saatten fazla geçen paylaşımlar takvimdeki boş saatlere taşınır.
- Sonucu belirsiz kalan paylaşım kendiliğinden tekrarlanmaz; aynı video iki kez çıkmasın diye size sorulur.

## Komutlar

| Komut | İş |
|---|---|
| `pnpm video "konu"` | Tek video üretir (boşsa konuyu sistem seçer) |
| `pnpm test` | Birim ve akış testleri |
| `pnpm e2e` | Uçtan uca testler ve QA (yaklaşık 6 dakika, Chrome gerekir) |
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
- Fotoğraflar Wikimedia Commons ve Openverse'ten gelir; yalnız CC0, kamu malı ve CC BY lisanslılar kullanılır. Fotoğrafçı adı ekranda ve video açıklamasında yazar.
- Haritalar OpenFreeMap (© OpenMapTiles, veri OpenStreetMap), yürüyüş yolları FOSSGIS sunucusundan gelir.
- Codex girişi yalnız yerel kullanım içindir; OpenAI bu girişin ticari veya barındırılan hizmetlerde kullanılmasına izin vermez.
- Remotion bireyler ve en çok 3 çalışanlı şirketler için ücretsizdir.

## Geliştirme belgeleri

Kararlar, aşamalar ve backlog: [docs/README.md](docs/README.md)
