# 008 Ekip takibi ve Docker: Plan

Durum: bitti, onaylandı (1 Ocak 2027)

## Ekranlar

**Ekip** (menüde, Üretim altında): sekiz agent'ın kartı. Her kartta o an ne yaptığı ("Web'de arıyor: neymar transfer bedeli", 1 dk 12 sn), sırada mı, boşta mı olduğu ve son işi yazar. Altında bütün videoların son agent işleri, her biri kendi videosuna bağlı.

**Videonun ekip sayfası** (`/videolar/6/ekip`): yalnız o videonun geçmişi. Taslaklara göre sıralı; her işte kim, ne yaptı, kaç saniye sürdü, sonucu ne. Açılınca agent'a giden ve ondan gelen tam metin okunur. Sizin yaptıklarınız da (not, durdurma, onay) aynı sırada durur.

## Yapılacaklar

### A. Kayıt
1. **İş kaydı:** `agent_runs` tablosu: video, taslak, agent, iş, durum (sırada, çalışıyor, bitti, hata, durduruldu, yarıda kaldı), süre, o anki uğraş, sonuç. Tam metinler veritabanını ve yedekleri şişirmesin diye video klasöründe ayrı dosyada durur ve 30 günlük temizlikte silinir; özet kalır. Doğrulama: birim testi.
2. **Kaydın kaynağı:** Claude çağrıları tek noktada (`claude.ts`) kaydedilir; web aramaları canlı yazılır. Seslendirme, kurgu ve Codex çizimi de ilgili agent'ın işi olarak görünür. Ekip kapalıyken de çalışır. Doğrulama: e2e'de üretilen videonun kaydı, çağrı sayısıyla karşılaştırılır.
3. **Ayrı geçmiş:** Değişiklik isteği eski kayıtları silmez. Doğrulama: e2e, iki videonun kayıtları karışmaz.

### B. Ekranlar
4. **Ekip sayfası ve videonun ekip sayfası.** Ana sayfadan, video ve onay ekranından bağlantı. Doğrulama: e2e; açık ve koyu tema, 1280 ve 390 piksel.

### C. Kontrol
5. **Durdur ve sürdür:** Üretilen veya sıradaki video durur, açık agent işleri kesilir, biten işler saklanır; sürdürünce kaldığı adımdan devam eder. Duran video ötekileri bekletmez. Doğrulama: e2e'de toplantı, ses ve kurgu sırasında durdurma; birim testi.
6. **Yeniden yaptır:** Çalışan iş kesilip baştan yaptırılır. Bitmiş iş (fotoğraf, video, metin, ses, kurgu) video hazırken yeniden yaptırılırsa yalnız o agent'ın payı yenilenir. Doğrulama: e2e.
7. **Agent'a not:** Bir agent'a, isterseniz tek sahne için not. Üretim sürerken işi yapanlar notu sıradaki taslakta uygular; bunun için gerekirse fazladan bir taslak yapılır. Denetçiler ve izleyici sonraki bütün izlemelerde göz önünde tutar. Video hazırsa not, yalnız o agent'la yeni bir taslak başlatır. Doğrulama: e2e, notun "uygulandı" işareti.
8. **Plan onayı:** Kanal ayarlarında kapalı başlayan anahtar. Açıksa toplantıdan sonra video "Plan onayı bekliyor" durumuna geçer, bildirim gelir. Özeti ve görevleri düzeltip onaylar veya toplantıyı notunuzla yineletirsiniz. Doğrulama: e2e.

### D. Docker
9. **`video-otomasyon` projesi:** İki servis, tek imaj: `panel` ve `isci`. Docker Desktop'ta tek grup olarak durur; oradan başlatılır, durdurulur, kayıtları okunur. Çökerse ve Docker açılınca kendiliğinden kalkar; sağlık denetimi vardır. Panel yalnız bu bilgisayardan açılır. Doğrulama: gerçek konteynerlerle ayrı bir test projesi.
10. **Veri:** Videolar, müzik, modeller ve yedekler `data` klasöründe kalır. Veritabanı Docker diskine (`video-otomasyon_veritabani`) taşınır; günlük yedeği `data/yedek` klasörüne alınır. Anahtarlar `data/gizli/.env` dosyasına taşınır, imaja girmez. Doğrulama: kopya veriyle taşıma, satır sayısı ve bütünlük denetimi; imajda anahtar taraması.
11. **Konteyner uyumu:** Saat dilimi, tek işçi denetimi, Codex'e kodla giriş, Mac'teki yerel servislere erişim. Codex için bu bilgisayardaki `~/.codex` klasörü bağlanır, bugünkü giriş geçerli kalır. Doğrulama: birim testi ve gerçek Codex durumu.
12. **Baslat.command:** Docker'ı açar, derler, başlatır, paneli açar ve penceresini kapatır. Yalnız ilk kurulumda ve yeni sürümde gerekir. Doğrulama: çift tıklama denemesi.

### E. Mac yardımcısı
13. **Yardımcı:** `~/Library/Application Support/Video Otomasyon` altına kurulan, penceresiz bir betik. Bildirimleri gösterir; üretim sürerken veya yakında paylaşım varken Mac'i uyanık tutar; seçilirse oturum açılınca Docker'ı başlatır. Sistem sayfasında durumu görünür, oradan kapatılır. Eski otomatik başlatma kaydının yerine geçer. Doğrulama: gerçek bildirim ve `pmset` çıktısı, birim testi.

### F. Kapanış
14. **Testler:** Yeni `takip.test.ts`, `takip.e2e.ts`, `docker.e2e.ts`; eski testlerin tamamı.
15. **Gerçek deneme:** Docker'da, kopya veriyle bir gerçek video; süre ve bellek ölçülür, durdurma ve not denenir.
16. **Belgeler ve sürüm 1.5.0.** Canlı sistem size sorularak Docker'a geçirilir.

## Plan review

Plan mevcut kodla karşılaştırıldı.

### Artılar
- Bütün Claude çağrıları tek işlevden geçiyor; kayıt ve kesme oraya eklenince hiçbir agent dışarıda kalmaz.
- Ara dosyalar içeriğe göre adlandığı için durdurulan video ses, görüntü ve çizimi yeniden yapmadan sürer.
- "Yorum sahibine gider" düzeni hazır; not ve yeniden yaptırma aynı yolu kullanır, ikinci bir düzeltme yolu doğmaz.
- Terminal penceresi kalmaz; yanlışlıkla kapatma ve iki kez açma sorunu biter.

### Eksiler ve riskler
- Üretim yaklaşık beşte bir yavaşlar (kurgu %19, ses %26); Claude'un düşünme süresi değişmez.
- Docker Desktop hep açık kalır ve bellek tutar. İmaj diskte 4-5 GB yer kaplar.
- Veritabanı artık Finder'da görünmez. Docker'ın diskleri silinirse son günlük yedeğe dönülür.
- Not ve yeniden yaptırma fazladan Claude hakkı harcar.
- Bir iş yarıda kesilince o işin harcadığı hak geri gelmez.

### Plana yansıyan değişiklikler
- Veritabanı da `data` klasöründe kalacaktı; denemede hata verince Docker diskine alındı. Aynı nedenle Codex'in çalışma kayıtları da oraya taşınır.
- Tam metinler veritabanına yazılacaktı; video başına yaklaşık 50 çağrı günlük 14 yedeği şişireceği için dosyaya alındı.
- Durdurma isteği, hatayı yakalayıp süren her adımdan sonra ayrıca denetlenir.
- Denetçi ve izleyicinin bitmiş işine "yeniden yaptır" konmadı: her yeni taslağı zaten yeniden izliyorlar. Onlara not yazılır.
- Ses için üçüncü bir servis düşünüldü; yalnız bekleyip bellek tutacağı için eklenmedi.
- Bildirim, uyanık tutma ve otomatik başlama bugün üç ayrı yerde; hepsi yardımcıda birleşir, eski yollar silinir.

## Onay

1 Ocak 2027: "Evet, onaylıyorum".
