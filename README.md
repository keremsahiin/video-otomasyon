# Video Otomasyon

Bir prompttan Türkçe dikey videolar üretir, onayınıza sunar, YouTube, Instagram ve X'te paylaşır, istatistikleri toplar. Tamamı bu bilgisayarda çalışır.

## Başlatma

[Docker Desktop](https://www.docker.com/products/docker-desktop) kurulu olmalı. `Baslat.command` dosyasına çift tıklayın: Docker'ı açar, sistemi derler, başlatır ve paneli (http://127.0.0.1:4300) açar. İlk seferde 5-10 dakika sürebilir. Pencere iş bitince kapanır.

Bu dosya yalnız ilk kurulumda ve yeni sürümde gerekir. Sonrasında sistem Docker Desktop'taki `video-otomasyon` grubunda durur, oradan durdurulur ve başlatılır:

| Servis | İş |
|---|---|
| `panel` | Ekranlar |
| `isci` | Video üretimi, paylaşım, istatistik |

Docker'ın yapamadığı üç işi penceresiz bir Mac yardımcısı yapar: bildirim gösterir, üretim sürerken Mac'i uyanık tutar, isterseniz oturum açılınca Docker'ı başlatır. Sistem sayfasından yönetilir, `mac/kur.sh kaldir` ile silinir.

## İlk kurulum

1. **Bağlantılar:** Claude setup token'ı girin ve Codex'in bağlı olduğuna bakın; değilse "Codex'e gir" ile ChatGPT hesabınızla girin. Gerçek video ve fotoğraflar için ücretsiz [Pexels](https://www.pexels.com/api/) ve [Pixabay](https://pixabay.com/api/docs/) anahtarlarını ekleyin; en çok farkı bunlar yaratır. Pixabay tek başına yeter (Pexels 1 Ocak 2027'de yeni anahtar vermiyordu).
2. **Kanal ayarları:** Promptu, süreyi, günlük sayıyı ve sesi belirleyin.
3. **Konular:** Soldaki "Yeni konu" ile bir konu açın (ör. Tarih). Kendi promptu, rengi, tasarımı ve sesi olabilir.
4. **Konu sayfası:** "Ne üretelim?" kutusuna isteğinizi yazın. Kaliteyi beğenince "Günlük üretim"i açın.
5. Hesapları açınca Bağlantılar'dan ekleyin. Bağlı olmayan platformlar Takvim'de elle paylaşım için hazır bekler.

## Panel

| Ekran | İş |
|---|---|
| Ana sayfa | Yeni istek, üretimin hangi adımda olduğu, konu özetleri, günlük üretim ve otomatik paylaşım anahtarları, izlenme grafiği |
| Onay | Solda bekleyenler, sağda video. İsteğinizdeki şartların listesi, ekibin taslakları ve yorumları, metin düzenleme, onaylama, reddetme, "şunu değiştir" |
| Ekip | Süren videolarda hangi agent ne yapıyor, son sözleri, ekibin çıkardığı dersler, son işler. Videoyu durdurma, agent'a not yazma, işi kesip yeniden yaptırma |
| Videonun ekip sayfası | Ekip sohbeti ve sizin yazdıklarınız; yalnız o videonun agent geçmişi: taslak taslak kim ne yaptı, kaç saniye sürdü, agent'a giden ve ondan gelen tam metin |
| Konu | Konunun serileri, bölümleri ve ayarları |
| Seri | İstek, şartlar, bölümler, devam bölümü üretme, sıradaki bölümü çıkarma |
| Tüm videolar | Arama; konu, durum ve etiket süzgeci |
| Takvim | Planlanan paylaşımlar, saat değiştirme, iptal, TikTok için indirme ve metin kopyalama |
| Paylaşımlar | Yayınlanan gönderiler, linkler, platform toplamları |
| Yorumlar | Bağlı hesaplardan gelen yorumlar |
| Kanal ayarları | Tam ekip, plan onayı, prompt, süre, tarz, ses, günlük sayı, yayın saatleri, yeni kanal |
| Bağlantılar | Codex durumu ve kalan hak, anahtarlar, sosyal medya hesapları, başka yapay zeka servisleri |
| Sistem | Mac yardımcısı, bildirim, uyanık tutma, Mac açılınca başlama, temizlik, yedek, modeller |

## İşleyiş

istek → bölümlere ayırma → ekip toplantısı → araştırma, arşiv keşfi ve ses seçimi (birlikte) → senaryo → doğruluk kontrolü → kağıt üstü inceleme → ses ile görüntüler (birlikte) → müzik, efekt ve kurgu → son izleme ve düzeltme turları → onay → paylaşım → istatistik

- Bir istek birden çok video istiyorsa bölümlere ayrılır ve hepsi aynı seride durur. Devam bölümü öncekileri bilir, tekrar etmez.
- Günlük üretim, bu ayarı açık olan konular arasında sırayla döner.
- Her sahnenin arkasında gerçek video veya fotoğraf akar ve 2-3 saniyede bir değişir. Sıra: Pexels, Pixabay, Wikimedia, Openverse; hiçbiri uymazsa Codex çizer. Kullanılan görüntülerin sahipleri açıklamaya yazılır.
- İstekteki süre, sahne saniyeleri ve renkler aynen uygulanır. Yapılamayacak istekler (telifli maç görüntüsü gibi) üretim bitmeden nedeniyle gösterilir.
- Müzik ve ses efektleri bu bilgisayarda üretilir, telif doğurmaz. `data/muzik` klasörüne dosya koyarsanız onlar çalar.
- Her videoda sekiz agent çalışır: fotoğrafçı, videocu, metin yazarı, seslendirme yönetmeni, kurgucu, iki denetçi ve bir izleyici. Önce isteğinizi birlikte okur, birbirlerine yanıt verir, ortak plan yaparlar. Sonra birbirini beklemeyen bütün işler aynı anda yürür.
- Sırada iş varsa iki video birlikte üretilir. Seslendirme ve kurgu teker teker yapılır; aynı serinin bölümleri sırayla üretilir.
- Agent'lar iş ortasında birbirine danışır ve katılmadığı yoruma itiraz eder. Sizin notunuza ve şartınıza itiraz edilmez.
- Ekip sohbetine yazınca ilgili agent cevap verir. Değişiklik isterseniz üretim sürerken sıradaki taslakta uygulanır, hazır videoda düğmeye basmanızı bekler.
- Onaylanan veya reddedilen videodan ekip kısa dersler çıkarır (agent başına en çok 10). Yanlış dersi Ekip sayfasından silin.
- Video size gelmeden en az 3 taslaktan geçer: kağıt üstünde, ilk kurgu, ikinci kurgu. Denetçiler ve izleyici her taslağı inceler, yorum işin sahibine gider. Eksik kalırsa 4. taslak yapılır, en iyi taslak saklanır; kalan eksik nedeniyle onay ekranında görünür.
- Seslendirme yönetmeni okuyan sesi, hızı ve duraklamaları seçer. Her cümle üç kez okunur, en canlı ve doğru okuma kalır. Agent'lar sesi duyamaz, ölçüme bakar.
- Üretilen video durdurulup kaldığı yerden sürdürülebilir. Bir agent'a not yazılınca not işin sahibine gider; video hazırsa yalnız o agent'la yeni bir taslak başlar.
- Plan onayı Kanal ayarlarından açılırsa üretim ekip toplantısından sonra durur, planı okuyup düzeltir ve onaylarsınız.
- Tam ekip Kanal ayarlarından kapatılabilir. O zaman tek denetçi videoyu izler ve eksik varsa en çok 3 kez düzeltir; daha hızlıdır ve daha az Claude hakkı harcar.
- Yapay zeka sahnelerini Codex çizer, ChatGPT üyeliğinizin Codex hakkından düşer. Arka plan ve öndeki nesne ayrı çizilir; hareket bu bilgisayarda kurulur.
- Codex hakkının %80'i dolunca (Bağlantılar'dan değişir) videolar Codex'siz üretilir. Ücretli bir servise kendiliğinden geçilmez.
- Arşiv görüntüleri ve haritalar anahtar istemez, ama futbol gibi konularda az sonuç verir.
- Üretim yarıda kalırsa kaldığı yerden sürer. "Şunu değiştir" isteği işin sahibine gider, yalnızca değişen sahnelerin sesini ve görselini yeniler.
- Otomatik paylaşım açıkken bile kontrolde sorun çıkan video onay bekler.
- Claude sınırı dolar veya internet kesilirse video beklemeye alınır, 30 dakika sonra yeniden denenir.
- Bilgisayar kapalıyken saati 2 saatten fazla geçen paylaşımlar takvimdeki boş saatlere taşınır.
- Sonucu belirsiz kalan paylaşım kendiliğinden tekrarlanmaz; aynı video iki kez çıkmasın diye size sorulur.

## Komutlar

| Komut | İş |
|---|---|
| `docker compose up -d --build` | Derler ve başlatır (`Baslat.command` bunu yapar) |
| `docker compose stop` | Durdurur |
| `docker compose logs -f isci` | Üretim kayıtlarını canlı gösterir |
| `docker compose exec isci pnpm video "konu"` | Tek video üretir (boşsa konuyu sistem seçer) |
| `pnpm basla` | Geliştirirken Docker'sız başlatır; Docker'daki sistem durdurulmuş olmalı |
| `pnpm test` | Birim ve akış testleri |
| `pnpm e2e` | Uçtan uca testler ve QA (yaklaşık 17 dakika, Chrome gerekir) |
| `pnpm docker-testi` | İmajı ayrı bir test projesinde derler ve dener |
| `pnpm tipler` | Tip kontrolü |

## Klasörler

- `src/pipeline` üretim adımları, `src/providers` yapay zeka servisleri, `src/publish` platformlar, `src/worker` zamanlama
- `remotion` video tasarımı, `python` yerel ses ve müzik, `app` panel
- `Dockerfile`, `compose.yaml`, `docker` servisler; `mac` Mac yardımcısı
- `data` videolar, modeller, müzik, günlük yedekler, anahtarlar (`data/gizli/.env`)
- Veritabanı Docker diskinde durur (`video-otomasyon_veritabani`); Mac klasöründeki dosyaya iki konteyner birlikte yazamıyor

## Yedekten dönmek

Yedekler her gün `data/yedek` klasörüne alınır. Veritabanı diski silinirse sistem açılırken en yeni yedeğe kendiliğinden döner. Belirli bir yedeğe dönmek için `YYYY-AA-GG` yerine yedeğin tarihini yazın:

```
docker compose stop
docker compose run --rm panel sh -c 'mkdir -p /db/eski && mv /db/otomasyon.db* /db/eski/ && cp /veri/yedek/otomasyon-YYYY-AA-GG.db /db/otomasyon.db'
docker compose up -d
```

Videolar ve anahtarlar yedeğe girmez.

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
