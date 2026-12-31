# 004 Video servisi ve Codex: Plan

Durum: bitti, 1 Ocak 2027

## Yapılacaklar
| No | İş | Nasıl doğrulanır |
|---|---|---|
| 1 | `src/providers/codex.ts`: güncel Codex proje paketi olarak eklenir, bilgisayardaki girişi kullanır. Çalışma kayıtları `data/` altında durur, kullanıcının Codex sürümü ve ayarları değişmez | Birim testi, gerçek çağrı, öncesi ve sonrası sürüm karşılaştırması |
| 2 | Bağlantılar'da Codex bölümü: bağlı mı, plan, 5 saatlik ve haftalık kalan hak, "Dene". Giriş yoksa "Codex'e gir" düğmesi tarayıcıyı açar | e2e: bağlı, bağlı değil, giriş iptali, hata |
| 3 | Kanal ayarlarında görseli çizen: Codex (varsayılan), OpenAI API (ücretli) veya eklenen servis. Eski kanallar Codex'e geçer | Eski veritabanı kopyasında yükseltme testi |
| 4 | Katmanlı sahne: Codex arka planı ve öndeki nesneyi ayrı çizer. Saydamlık bozuksa sahne yalnız arka planla kurulur | Birim testi, gerçek görsel |
| 5 | Hareket: kamera yaklaşma, uzaklaşma, kayma; öndeki nesnede yükselme, dönme; ortamda toz, yağmur, kar, kıvılcım veya sis | Kare karşılaştırması ve gözle inceleme |
| 6 | Senarist yeni sahneyi, hareketi ve ortamı seçer. Görüntüyle açılmak uygunsa ilk kareyi Codex çizer; kullanıcının hazır metni ve istediği görsel öncelikli kalır | Birim testi, gerçek senaryo |
| 7 | Video başına Codex sahnesi sınırı: varsayılan 6 (Kanal ayarı) | Senaryo kontrolü testi |
| 8 | Hak koruması: Codex hakkının %80'i dolunca görsel istenmez, sahne fotoğrafa veya yazıya döner ve onay ekranında yazar. Sınır ayardan değişir | Taklit hak yanıtıyla test |
| 9 | Biten görsel saklanır; yarıda kalan üretim aynı görseli yeniden çizdirmez. Aynı anda en çok 2 görsel | Yarıda kesme testi |
| 10 | Güvenlik: Codex boş klasörde, salt okunur ve onaysız komut çalıştıramadan çalışır; yalnız görsel tarifi alır. Gerçek kişi, logo ve yazı istenmez | Kod incelemesi, taklit Codex testi |
| 11 | Yapay zeka bilgisi: Codex görseli olan video paylaşımda bugünkü gibi yapay zeka içeriği olarak işaretlenir | Mevcut paylaşım testleri genişletilir |
| 12 | Gerçek deneme: Futbol isteği veri kopyasında yeniden üretilir, eski videoyla ve harcanan hakla karşılaştırılır | Video ve ölçüm |
| 13 | v1.2.0, `CHANGELOG.md`, kararlar, backlog, GitHub | Etiket ve uzak repo karşılaştırması |

## Plan review
**Artılar**
- Ek ücret yok; kapalı duran "yapay zeka görseli" tarzı açılır.
- `addFootage` içindeki dosya önbelleği ve yedek sahne düzeni aynen kullanılır.
- Hareket Remotion'da kurulduğu için yazı ve altyazı net kalır.

**Eksiler**
- Gerçek video değil: nesne ve kamera hareket eder, insan yürümez, top ağları dalgalandırmaz.
- Görsel başına 33-47 saniye ölçüldü; aynı anda iki görselle 3 katmanlı sahne videoya yaklaşık 2 dakika ekler.
- Codex paketi yaklaşık 390 MB yer kaplar.
- Kullanıcının kendi Codex işleriyle aynı hak paylaşılır (8. madde bunun için).

**Plandaki düzeltmeler**
- `codex exec` kaydedilen dosyanın yolunu ve hak bilgisini vermiyor; bunları veren `codex app-server` kullanılacak.
- Bilgisayardaki eski Codex çalışmadığı için güncel sürüm projeye eklenecek.
- "Çıkış" düğmesi çıkarıldı: bilgisayardaki girişi kapatır, kullanıcının kendi Codex'ini de etkilerdi.

## Onay
Kullanıcı 1 Ocak 2027'de onayladı: "Evet, onaylıyorum". Sahne sınırı: "En çok 6 sahne".
