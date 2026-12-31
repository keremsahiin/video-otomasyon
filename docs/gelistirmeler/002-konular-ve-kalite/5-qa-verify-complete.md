# 002 Konular ve video kalitesi: QA + verify + complete

Durum: tamamlandı

## QA

Testler: `tests/e2e/qa.e2e.ts` (eski ekranlar), `tests/e2e/qa-konu.e2e.ts` (yeni ekranlar). Gerçek panel, ayrı veri klasörü.

| Ekran | Öğe | Beklenen | Sonuç |
|---|---|---|---|
| Yeni konu | Boş, uzun, var olan ad; üç tasarım; "Konuyu aç" | Her hata kendi mesajını verir, konu farklı renkle açılır | Geçti |
| Konu ayarları | Her alanın hatası, tümünün kaydı, boşaltınca kanala dönüş, "Konuyu sil" | Videolar silinmez, ilk konuya taşınır | Geçti |
| İstek kutusu | Konu seçimi, boş istek, uzun istek, bekleyen ve hatalı plan yazıları, "Şimdi dene" | Doğru konuya seri açılır, neden görünür | Geçti |
| Seri | Bölüm satırları, adım çubuğu, izlenme, etiket, "Seriyi kaydet", "Devam bölümü üret", "Çıkar", "Seriyi sil" | Şartlar temizlenip kaydedilir, üretimi başlayan bölüm çıkarılamaz | Geçti |
| Video | Konu yolu, önceki ve sonraki bölüm, yer ve etiket değiştirme, devam bölümü | Seri sırası kendiliğinden düzelir | Geçti |
| Onay | Konulara göre liste, "Kontrol edin" işareti, şart listesi, onay, ret, değişiklik | Karar verince sıradaki video açılır | Geçti |
| Tüm videolar | Türkçe harfli arama, konu, durum, etiket, "Temizle", sayfalama, geçersiz adres | Süzgeçler birlikte çalışır | Geçti |
| Menü | Konu sayıları, seçili başlık, telefonda aç ve kapat | Sayfa seçilince kapanır | Geçti |
| Birden çok kanal | Menü ve konu listesi kanala göre ayrılır | Video başka kanala taşınamaz | Geçti |
| Bulunamayan sayfa | Olmayan seri ve konu | Türkçe hata sayfası | Geçti |
| Görünüm | 8 yeni ekran, açık ve koyu tema, 1280, 820 ve 390 genişlik | Taşma, soluk yazı, etiketsiz alan ve adsız düğme yok | Geçti |
| Eski ekranlar | 001'deki QA'nın tamamı yeni düzene uyarlandı | 15 test | Geçti |

## Verify

Kod `32e6a08` kaydında dondurulduktan sonra resmi komutlarla koşuldu (31 Aralık 2026, 20:50-20:55). Koşu sırasında yalnız belgeler değişti.

| Komut | Sonuç |
|---|---|
| `pnpm tipler` | Hatasız |
| `pnpm test` | 42/42 |
| `pnpm e2e` | 48/48 (23 e2e, 25 QA), atlanan yok |

İlk verify denemesi (20:33) testlerden geçti, ama aynı aşamadaki yükseltme denemesi 3 bulgu çıkardı; 4. aşamaya dönüldü (22, 23 ve 24. bulgular).

## Yapılmayan testler

- OpenAI görseli, Pexels, ElevenLabs, YouTube, Instagram, X: gerçek anahtar ve hesapla denenmedi (backlogda).
- Sesin kulağa nasıl geldiği: beğeni kullanıcıda.
- "Mac açılınca başla": gerçek bir oturum açılışıyla denenmedi.
- Günde 8-10 fotoğraflı video: uzun süreli üretim denenmedi (backlogda).

## Complete

31 Aralık 2026'da 1.1.0 olarak tamamlandı. Sonraya kalanlar [BACKLOG.md](../../BACKLOG.md) içinde.
