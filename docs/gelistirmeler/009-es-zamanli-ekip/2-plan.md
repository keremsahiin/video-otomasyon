# 009 Eş zamanlı ekip: Plan

Durum: bitti, onaylandı (2 Ocak 2027)

## Yapılacaklar

### A. Aynı anda çalışma

1. **İki video birlikte.** İşçi iki videoyu birden üretir. Aynı serinin iki bölümü birlikte üretilmez; konusunu sistemin seçtiği videolar konuyu sırayla seçer. *Doğrulama:* iki istek verilir, ikisi birden "Üretiliyor" olur; seride ikinci bölüm birinciyi bekler; iki günlük video farklı konu alır; birini durdurmak ötekini etkilemez.
2. **Ağır işler sırayla.** Seslendirme ile kurgu bütün videolar arasında tek sırada yapılır, Codex çizimleri de kendi sırasında. Bekleyen iş panelde "Sırasını bekliyor" görünür. *Doğrulama:* iki videonun kayıtlarında seslendirme ve kurgu saatleri hiç çakışmaz.
3. **8 Claude oturumu.** Sınır 4'ten 8'e çıkar; arkadaşına cevap verenlerin ayrıca 4 yeri olur. *Doğrulama:* bütün yerler soru soranlarla doluyken cevaplar gelir.
4. **Paylaşılan hazırlık.** Plan çıkınca yedi agent birlikte başlar: metin yazarı ve iki denetçi araştırmayı bölüşür, fotoğrafçı ve videocu arşivlerde neyin bulunduğuna bakar, seslendirme yönetmeni sesi, kurgucu müziği ve tempoyu seçip metin yazarına önerisini söyler. Metin bunlarla yazılır. Hazırlık kaydedilir, yarıda kalan üretim onu yinelemez. *Doğrulama:* yedi işin saatleri çakışır; bulunan bilgiler ve görüntüler metin yazarının isteminde yer alır.
5. **Ses ve görüntü birlikte.** Seslendirme sürerken görseller çizilir, haritalar hazırlanır, çekimler aranır. Süresi yetmeyen çekim ses bitince tamamlanır. *Doğrulama:* saatler çakışır; sonuç sırayla üretilenle aynı kurallara uyar (her çekim sahnesini doldurur, aynı kare iki kez gelmez).
6. **Erken başlama.** Metin yazarı yorumları işlerken yorum almayan sahneler seslendirilir ve görüntüleri aranır. *Doğrulama:* dokunulmayan sahnenin sesi bir kez üretilir.
7. **Yarım iş kalmaz.** Birlikte yürüyen işlerden biri hata verirse öteki bitene kadar beklenir, sonra hata bildirilir. *Doğrulama:* birim testi; durdurma isteğinde arkada iş kalmaz.

### B. Fikir alışverişi

8. **Toplantıda yanıt.** Görüşlerden sonra herkes ötekilerin sözünü okur, katıldığını, karşı çıktığını veya eklediğini söyler (kişi başı en çok 2 söz). Planlayan bunları karara bağlar. *Doğrulama:* yanıtlar sohbette ve plan isteminde görünür.
9. **İş ortasında soru.** Metin yazarı, seslendirme yönetmeni, kurgucu, fotoğrafçı ve videocu bir arkadaşına soru sorup cevabını bekler (iş başına en çok 2 soru; cevaplayan başkasına soramaz). *Doğrulama:* soru ve cevap sohbette, cevap soranın oturumunda görünür; üçüncü soru geri çevrilir.
10. **İtiraz ve uzlaşma.** Agent katılmadığı denetçi veya izleyici yorumuna nedeniyle itiraz eder; yorumu yazan vazgeçer, ısrar eder veya orta yol önerir. Sonuç son sözdür ve yorumun yanında yazar. Kullanıcının notuna ve şartına itiraz edilmez. *Doğrulama:* üç sonuç ayrı ayrı denenir; vazgeçilen yorum uygulanmaz, ötekiler uygulanır.

### C. İnsan gibi

11. **Ad ve kişilik.** On agent'ın adı, huyu ve konuşma biçimi olur. Kartlarda, sohbette ve yorumlarda ad görevle birlikte yazar. Üslup yalnız ekip içinde kalır. *Doğrulama:* kişilik tarifi istemlerde var; gerçek denemede videonun metninde izi yok.
12. **Ekip sohbeti.** Videonun ekip sayfasında mesajlaşma grubu gibi akan konuşma: kim, kime, ne dedi, ne zaman. Ekip sayfasında süren iki videonun kartları ve son sözleri yan yana durur. *Doğrulama:* tarayıcı testi, telefon ve masaüstü görünümü.
13. **Sohbete katılma.** Kutuya yazılan söze ilgili agent cevap verir. Değişiklik isteniyorsa üretim sürerken doğrudan o agent'ın işine eklenir. Video hazırsa sözün altında "Uygula ve yeniden üret" düğmesi çıkar; siz basmadan üretim başlamaz. *Doğrulama:* soru, değişiklik, hazır video, yayınlanmış video ve dolu hak durumları.
14. **Deneyim.** Video onaylanınca veya reddedilince ekip yorumlardan, notlarınızdan ve sonuçtan agent başına en çok bir kısa ders çıkarır. Dersler sonraki videoların istemlerine girer, kanal başına agent'ta en çok 10 ders durur. Ekip sayfasında okunur ve silinir. Eski videolardan ders çıkarılmaz. *Doğrulama:* onay ve ret sonrası ders; silinen ders istemden çıkar.

### D. Bitiriş

15. **Testler.** Birim, tarayıcı ve Docker testleri; taklit Claude yeni konuşmaları karşılar.
16. **Gerçek deneme.** Ayrı Docker projesinde, kopyalanmış veriyle iki video birlikte üretilir. Süre, çağrı, hak ve bellek 008 ile karşılaştırılır.
17. **Belgeler ve sürüm.** README, KARARLAR, CHANGELOG, v1.6.0.

## Plan review (15 dakika)

Plan mevcut kodla karşılaştırıldı.

### Artılar

- Ara dosyalar içeriğe göre adlandırılıyor. Erken yapılan ses ve görüntü sonraki adımda kendiliğinden bulunur, ayrı bir eşleştirme gerekmez.
- Her agent işi zaten video bağlamıyla kaydediliyor. İki video birlikte üretilince geçmişler karışmaz.
- Not, yorum ve taslak yolu hazır. Sohbetten gelen istek ve itiraz aynı yolu kullanır.
- İkinci taslakta metin düzeltilirken ses başlayacağı için ölçülen videoda 80 saniyeye yakın bekleme kalkar.

### Eksiler ve riskler

- Çağrı sayısı artar: hazırlık 7, toplantı yanıtı 8, soru, itiraz ve ders birlikte 10 kadar. Beklenen 48 yerine 70-75.
- Arama önbelleği aynı anda iki kez yazılırsa ikincisi hata verir (geçici dosya adı süreç numarası).
- Görüntü aramasının çekim süresine ihtiyacı var, süre ise ses bitince belli oluyor.
- Erken aramada bulunamayan çekim, son geçişte bir daha aranırsa Claude çağrısı iki katına çıkar.
- Codex girişi tek dosyada duruyor; iki çizim oturumu birlikte girişi yenilerse giriş bozulabilir.
- `Promise.all` bugün de bir hata çıkınca ötekileri arkada bırakıyor.
- Hazır videoda sohbete yazılan bir söz üretimi kendiliğinden başlatırsa kullanıcı şaşırır.

### Plana yansıyan değişiklikler

- Önbellek dosyasının geçici adı her yazımda ayrı olacak (madde 2).
- Erken arama metinden hesaplanan süreyle ve payla yapılacak, bulunamayanlar son geçişe bildirilecek (madde 5).
- Codex çizimleri videolar arasında sıraya girecek (madde 2).
- Ekipteki bütün birlikte yürüyen işler madde 7'deki düzene geçirilecek.
- Hazır videoda düğmeyle onay eklendi (madde 13).
- Araştırma notları çıksa da doğruluk editörü bitmiş metni bağımsız denetlemeyi sürdürecek.

## Onay

Kullanıcı planı 2 Ocak 2027'de onayladı.
