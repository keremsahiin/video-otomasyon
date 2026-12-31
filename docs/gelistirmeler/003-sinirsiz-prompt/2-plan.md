# 003 Sınırsız prompt: Plan

Durum: bitti

## Yapılacaklar

1. **Kutular:** İstek ve devam bölümü kutularından karakter sınırı kalkar, gönderim boyutu yükselir. Doğrulama: 100 bin karakterlik istek panelden gönderilir, veritabanında eksiksiz durur.
2. **Şartlar:** Sayı sınırı kalkar. Doğrulama: 40 şartlı istek 40 şartla videoya ulaşır.
3. **Hazır metin:** Planlayıcı istekteki hazır sahneleri ayırır. Metnin istekte gerçekten geçtiği kodla denetlenir. Senaryoda seslendirme birebir kalır, ekran yazılarının göründüğü kodla denetlenir. Doğruluk denetimi metni değiştirmez, uyarı yazar.
4. **Süre:** İstekteki süre videoya kaydedilir ve ayarların önüne geçer. Hazır metin süreye sığmıyorsa ses biraz hızlanır, yine sığmazsa nedeni onayda yazılır.
5. **Devam bölümü ve değişiklik isteği:** Aynı okuma bunlarda da yapılır.
6. **Görünüm:** Kutu yazdıkça büyür. Uzun istek ve şartlar kısa görünür, tıklayınca açılır.
7. **Çok uzun metin:** Claude'un okuyabileceğini aşan metinde anlaşılır hata çıkar.
8. **Gerçek deneme:** Kullanıcının Futbol promptu ayrı veri klasöründe baştan sona üretilir.

## Plan review

### Artılar

- Hazır metin koda dayalı denetlenir, Claude'un sözüne bırakılmaz.
- Eski videolar etkilenmez; veritabanına yalnız yeni sütunlar eklenir.

### Eksiler ve riskler

- Devam bölümü ve bazı değişiklik istekleri bir kısa Claude çağrısı daha yapar.
- "Tam 30 saniye" ile hazır metin çelişebilir. Metin önceliklidir.
- 3D sahne, ses efekti ve yapay zeka videosu gibi istekler bu sürümde de karşılanmaz.

### Plana yansıyan değişiklikler

- Kullanıcı metni değiştirmek isteyince birebir kuralının engel olmaması için 5. madde eklendi.

## Onay

1 Ocak 2027: "Evet, onaylıyorum". İki ek de seçildi: süreyi istekten al, hazır metni aynen kullan.
