# 006 Pixabay ile gerçek görüntü: Plan

Durum: bitti, onaylandı (1 Ocak 2027)

## Yapılacaklar
1. **Daha çok aday:** Genel sahnede Pixabay'den 10 videoya, toplam 14 adaya bakılır. Doğrulama: birim testi; gerçek aramada 6 sahnenin dolması.
2. **Gerçek çekim önce:** Yapay zeka görselleri elenir, seçim kuralı gerçek çekimi çizim ve 3D'ye tercih eder. Doğrulama: birim testi, karelere bakmak.
3. **Daha net video:** 60 MB altındaysa 1440 satırlık kopya indirilir. Doğrulama: birim testi.
4. **Futbol araması:** Senarist İngilizce aramada "football" yerine "soccer" yazar. Doğrulama: gerçek üretimin arama sözleri.
5. **Panel yazısı:** Bağlantılar'da Pexels'in şu an yeni anahtar vermediği, Pixabay'in tek başına yettiği yazar. Doğrulama: e2e ve ekran görüntüsü.
6. **Gerçek üretim denemesi:** Şampiyonlar Ligi isteği ayrı kopyada Pixabay ile yeniden üretilir, kareleri incelenir.
7. **Sürüm 1.3.1:** testler, GitHub'a gönderim, panelin yeniden açılması.

## Plan review
### Artılar
- Değişiklik küçük, veritabanına dokunmuyor; kazancı gerçek aramada ölçüldü (3/6 yerine 6/6).
### Eksiler ve riskler
- Claude sahne başına daha çok önizlemeye bakar: kullanım biraz artar.
- Büyük kopya daha çok indirme demek. Sınır 60 MB.
- Pixabay'de dikey ve marka içermeyen futbol videosu az; bazı sahneler fotoğraf olur.
### Plana yansıyan değişiklikler
- Aday sınırı yalnız genel sahnede artırıldı; adı belli yerlerin arşiv araması aynı kaldı.

## Onay
1 Ocak 2027: "Evet, onaylıyorum".

**Değişiklik (1 Ocak 2027, kullanıcı onayladı: "Evet, çıkar"):** "Düşük kaliteli işaretliler sona alınır" maddesi çıkarıldı. Pixabay iyi futbol videolarını da böyle işaretliyor; sıralama 6 sahnenin 2'sini boş bırakıyordu.
