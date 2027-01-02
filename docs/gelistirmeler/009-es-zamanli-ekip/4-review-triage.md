# 009 Eş zamanlı ekip: Review + triage

Durum: bitti

## Tur 1

### Bulgular

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 1 | Orta | Metni başka bir servis yazarken, hazırlıkta bilgi toplandıysa değişiklik isteği yeni araştırma başlatmıyordu; servis webe çıkamadığı için istenen yeni bilgi bulunamazdı | `script.ts` | Düzelt | Değişiklikte araştırma yeniden yapılır |
| 2 | Orta | Sohbete yazılan 2000 karakterden uzun söz sessizce kesiliyordu | `trace.ts` | Düzelt | Kullanıcının sözü olduğu gibi saklanır, yalnız agent sözleri kısaltılır |
| 3 | Orta | Telefonda "Son işler" listesinde video adı harf harf alt alta düşüyordu, satırlar çok uzuyordu | `crew.tsx` | Düzelt | Video adı işin altında durur |
| 4 | Düşük | Geçmiş, son işler ve notlar listesinde agent'ın adı yazmıyordu (plan maddesi 11) | `crew.tsx`, `lib.ts` | Düzelt | Ad ve görev birlikte yazar |

### Gerçek deneme
Ayrı Docker projesinde, gerçek verinin kopyasıyla, gerçek Claude, Codex ve Pixabay ile iki video birlikte üretildi (ahtapotun kalpleri, Venüs'te bir gün). Sosyal medya anahtarı yoktu, hiçbir şey paylaşılmadı. Deneme boyunca Mac'te iki geliştirme oturumunun testleri de koşuyordu (yük 20-65); seslendirme ve kurgu süreleri bu yüzden 008 ile karşılaştırılamaz.

| Ölçü | 008 (tek video) | 009 (iki video birlikte) |
|---|---|---|
| Süre | 14,2 dk | 22,6 dk ve 20,2 dk; ikisi birden 22,6 dk |
| Claude çağrısı | 48 | 59 ve 61 |
| Metni yazma | 209 sn (canlı sistem, 7 numara) | 32 ve 34 sn |
| Sırada bekleme (seslendirme ve kurgu) | yok | 462 ve 384 sn |
| En yüksek bellek | 3,6 GB | 4,6 GB (Docker'a ayrılan 7,75 GB) |
| Video süresi | 20,0 sn | 20,0 ve 20,0 sn |
| Karşılanmayan şart | | 0; biri "Emin olunamadı" |

- Veri taşıma: 6 video eksiksiz geldi, hiçbirinden ders çıkarılmaya çalışılmadı.
- Hata veren veya kesilen iş olmadı.
- Toplantıda 24 itiraz ve 8 yanıt çıktı, planı değiştirdi: ahtapot videosunun açılışı ve sahne sayısı, Venüs videosunda "gün" tanımı ve atmosfer sahnesinin görüntüsü.
- Kullanıcı gibi sohbete yazıldı: soruya iki kişi gerekçeli cevap verdi, değişiklik isteği seslendirme yönetmeninin işine eklendi.
- İş ortasında kimse arkadaşına soru sormadı, yorumlara itiraz çıkmadı. İki yol bu yüzden deneme verisinin kopyasında, gerçek Claude ile ayrıca sınandı (21 saniye): Ozan işinin ortasında Mert'e açılış geçişini sordu ve cevaba göre okuma hızını 0,95'ten 0,92'ye indirdi; bilerek kötü yazılan iki yoruma Mert ve Defne itiraz etti, yorumu yazanlar gerekçesiyle vazgeçti ve yorumlar uygulanmadı.

## Tur 2
Bütün kod farkı baştan okundu, başarısız testlerin nedeni arandı.

### Bulgular

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 5 | Orta | Ekibin sekiz Claude yeri doluyken kullanıcının yeni isteği okunmuyor, panelde planlanmayı bekliyordu | `plan.ts`, `claude.ts` | Düzelt | İstek okuma, sohbet cevapları gibi ayrı kapıdan geçer |
| 6 | Düşük | Test: taklit görüntü seçimi bir anda bittiği için "ses okunurken görüntü aranır" karşılaştırması ses sıradayken tutmuyordu | `birlikte.e2e.ts` | Düzelt | Karşılaştırma sesin sıraya girdiği andan yapılır |
| 7 | Düşük | Test: yüklü bilgisayarda 15 dakikalık bekleme yetmiyordu | `ekip.ts` | Düzelt | Üst sınır 30 dakika |
| 8 | Orta | Sohbette kurgucu yapılamayacak bir şeyin sözünü verdi: "son sahnenin müziğini sakinleştiririm, ötekilere dokunmam"; oysa videoda tek müzik çalar | `team.ts`, `chat.ts` | Düzelt | Müziğin ve efektin bütün videoda bir olduğu yazıldı, yalnız yapılabilenin sözü verilir. Aynı soruyla gerçek Claude'da doğrulandı |
| 9 | Orta | "Kaç kaynak kullandınız" sorusuna ekip "bilmiyorum" dedi; kaynak listesi kayıtlıydı ama ona verilmiyordu | `chat.ts` | Düzelt | Kaynaklar sohbete verilir. Aynı soruda altı kaynak adıyla sayıldı |
| 10 | Düşük | Hazır videodaki değişiklik önerisi, işi yapacak kişinin değil son konuşanın sözünün altında duruyordu | `chat.ts` | Düzelt | Öneri, işi yapacak kişinin sözünün altında durur |
| 11 | Düşük | Telefonda "Son işler" listesinin tarih sütunu fazla yer kaplıyor, işin yazısı dar kalıyordu | `crew.tsx` | Düzelt | Tarih sütunu içeriği kadar yer tutar |

8 ve 9, deneme verisinin kopyasında gerçek Claude ile çıktı. Aynı denemede onaylanan videodan üç ders çıktı (ses, metin, fotoğraf); üçü de başka konulara uygulanabilir.

## Tur 3
Ürün kodu `e066d73` kaydında dondurulduktan sonra 16 tarayıcı test dosyasının hepsi teker teker koşuldu.

| Dosyalar | Sonuç |
|---|---|
| Birim testleri, tip kontrolü | 106/106, hatasız |
| `qa-ekip`, `qa`, `qa-konu`, `konu`, `codex`, `denetim`, `baslat`, `takip-plan`, `sohbet` | 59/59 |
| `ekip`, `ekip-tur`, `takip`, `akis`, `goruntu`, `uzun`, `birlikte` | 46/46 |

### Bulgular
Yok. Sıfır bulguyla bitti.

## Sakin bilgisayarda ikinci gerçek deneme
2 Ocak 2027, 18.38. Son kodla, ayrı Docker projesinde iki yeni video birlikte üretildi (zürafaların uykusu, Satürn'ün yoğunluğu). Başka ağır iş koşmuyordu; yalnız ilk dakikada öteki oturumun bir testi kapanıyordu.

| Ölçü | 008 (tek video) | 009 (iki video birlikte) |
|---|---|---|
| Süre | 14,2 dk | 9,8 dk ve 9,0 dk; ikisi birden 9,8 dk |
| Claude çağrısı | 48 | 69 ve 68 |
| Sırada bekleme (seslendirme ve kurgu) | yok | 41 ve 39 sn |
| En yüksek bellek | 3,6 GB | 3,8 GB |
| Video süresi | 20,0 sn | 20,0 ve 20,0 sn |
| Karşılanmayan şart | | 0 |

- İş ortasında soru bu kez kendiliğinden soruldu: metin yazarı ve fotoğrafçı kurgucuya danıştı. Kurgucu görmediği kareyi görmediğini söyledi, uydurmadı.
- Toplantıda 27 itiraz ve 7 yanıt çıktı.

## Tur 4
İkinci denemede denetçinin bulduğu kusur incelendi.

| No | Önem | Bulgu | Yer | Triage kararı | Sonuç |
|---|---|---|---|---|---|
| 12 | Yüksek | Odağı kenara yakın fotoğraf yana kayarken ekranın kenarında siyah şerit açılıyordu (20 pikselden geniş). v1.0.0'dan beri var, yeni özellikten kaynaklanmıyor | `Short.tsx`, `timing.ts` | Düzelt | Kayma, büyütmenin açtığı payı aşmaz. Aynı fotoğraf eski ve yeni kodla kurgulandı: karanlık kenarlı kare 29'dan 0'a indi. Birim testi eklendi |

Son kodla bütün testler 5. aşamada baştan koşuldu.
