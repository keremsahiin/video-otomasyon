# Video Otomasyon: çalışma kuralları

Kullanıcıyla Türkçe konuş. Projenin ne olduğu `README.md`, kararlar `docs/KARARLAR.md`, geliştirme listesi `docs/README.md` içinde.

## Geliştirme süreci

Her geliştirme sırayla 5 aşamadan geçer. Aşama atlanmaz; bir aşamanın çıkış koşulu sağlanmadan sonrakine geçilmez. Her geliştirmenin klasörü `docs/gelistirmeler/NNN-kisa-ad/`, her aşamanın ayrı dosyası vardır (`docs/sablon/` kopyalanır).

1. **Analiz** (`1-analiz.md`): Fikir projeye göre uçtan uca incelenir, kararlar kullanıcıyla birlikte alınır. Çıkış: açık soru kalmadı.
2. **Plan** (`2-plan.md`): Kararlara göre yapılacaklar yazılır. Ardından 15 dakikalık plan review yapılır: plan mevcut kodla karşılaştırılır, projeye artıları ve eksileri yazılır, plan buna göre düzeltilir. Çıkış: kullanıcı planı onayladı.
3. **Build** (`3-build.md`): Kod analize ve plana göre yazılır. Plandan sapma gerekirse kullanıcıya sorulur ve kaydedilir. Çıkış: plandaki her madde bitti.
4. **Review + triage** (`4-review-triage.md`): Tüm kod incelenir, her adım uçtan uca (e2e) test edilir. Bulgular triage ile önem sırasına konup giderilir, sonra review baştan yapılır. Çıkış: son tur sıfır bulguyla bitti.
5. **QA + verify + complete** (`5-qa-verify-complete.md`): Her buton, yazı, açılır pencere ve hata mesajı test edilir. QA hatasız bitince verify: e2e ve QA testlerinin tamamı son kez koşulur. Bulgu çıkarsa 4. aşamaya dönülür. Çıkış: verify bulgusuz; geliştirme tamamlandı.

## Yeni geliştirme ve sürümler

Kullanıcı `/kerem` yazınca yeni bir özellik başlıyor demektir: `.claude/skills/kerem/SKILL.md` adımları işletilir ve beş aşama baştan sona uygulanır.

Sürüm `ana.özellik.düzeltme` biçimindedir ve her tamamlanan geliştirmede artar (`package.json`, `CHANGELOG.md`, git etiketi). Repo: https://github.com/keremsahiin/video-otomasyon (herkese açık; `data/`, `.env` ve anahtarlar gönderilmez).

## Kurallar

- Öneriyi uygulamadan önce kullanıcıya sor.
- Soruyu soru aracıyla (AskUserQuestion) sor ve cevap gelince aynı turda devam et. Sohbeti yalnızca iş tamamlanınca durdur.
- Kullanıcının atladığı veya "sonra yaparız" dediği her iş `docs/BACKLOG.md` dosyasına yazılır.
- Aşama dosyası iş yapılırken güncellenir. Test sonuçları gerçek çıktıya dayanır; çalıştırılmayan test "yapılmadı" diye yazılır.
- Aşama değişince `docs/README.md` tablosu güncellenir. Kalıcı kararlar `docs/KARARLAR.md` dosyasına eklenir.

## Komutlar

Sistem Docker'da çalışır (`compose.yaml`, proje adı `video-otomasyon`): `docker compose up -d --build` derler ve açar, `docker compose logs -f isci` kayıtları gösterir, `docker compose exec isci pnpm video "konu"` tek video üretir. Docker denemeleri ayrı proje adı, kapı ve veri klasörüyle yapılır (`pnpm docker-testi`).
`pnpm basla` sistemi geliştirirken Docker'sız açar, `pnpm test` testleri, `pnpm tipler` tip kontrolünü çalıştırır.
Veritabanı Docker diskinde, anahtarlar `data/gizli/.env` içindedir.
Testler gerçek `data/` klasörüne ve `.env` dosyasına dokunmaz (`OTOMASYON_KOK`, `OTOMASYON_VERI`).
