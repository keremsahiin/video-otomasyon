# 002 Konular ve video kalitesi: Analiz

Durum: bitti. Hedef sürüm: 1.1.0

## Fikir

Videolar konu konu gruplansın (ör. Tarih). Her konunun kendi promptları ve videoları olsun, aynı işin bölümleri bir arada dursun. Panel daha düzenli ve profesyonel olsun. Yapay zeka daha iyi video üretsin.

## Bugünkü durum

Gerçek kullanımdaki ikinci istek ölçü alındı: "İstanbul gezilecek yerler; Anadolu ve Avrupa yakası ayrı video olsun; telif sorunu çıkarmayan fotoğraflar koy; birbirine yakın yerlerden rota kur; sonda haritada göster."

| İstenen | Çıkan | Neden |
|---|---|---|
| İki ayrı video | Yalnız Anadolu yakası | Bir istek her zaman tek video üretiyor |
| Telifsiz fotoğraflar | Hiç fotoğraf yok | Fotoğraf yalnız Pexels veya OpenAI anahtarıyla geliyor, ikisi de yok |
| Sonda haritada rota | Durak listesi | Harita sahnesi yok |
| Yakın yerlerden rota | Var: 4 durak, 5 km | |
| Profesyonel görünüm | Her video aynı sarı ve siyah grafik | Tek tasarım var, bitmiş videoya kimse bakmıyor |

İsteğin karşılanmadığını sistem fark etmedi: video uyarısız onaya geldi. Asıl eksik bu.

Panelde videolar tek düz listede. Kanalın tek promptu var, konu kavramı yok. Onay kuyruğu videoları alt alta tam boy açıyor; 8-10 videoda kullanışsız olur.

## Kaynak araştırması (denendi)

| İhtiyaç | Kaynak | Sonuç |
|---|---|---|
| Gerçek fotoğraf | Wikimedia Commons, yedek olarak Openverse | Anahtarsız. Yer ve tarih konularında yüksek çözünürlüklü sonuç var. Wikimedia ara sıra "yoğun" hatası veriyor: tekrar deneme ve yedek şart |
| Lisans | CC0, kamu malı ve CC BY | Yalnız bunlar alınır, fotoğrafçı adı açıklamaya yazılır. BY-SA, NC ve ND alınmaz |
| Koordinat | Wikipedia, yedek olarak Nominatim | Anahtarsız çalışıyor |
| Harita | OpenFreeMap | Ticari kullanım ve video serbest; "© OpenMapTiles, OpenStreetMap" yazısı zorunlu |

## Riskler

- Arama ilk sonuçta yanlış veya çirkin kare getirebiliyor (denemede tabela ve 14000x1664 panorama çıktı). Fotoğrafı seçen bir göz gerekir: Claude adaylara bakıp seçer.
- Fotoğraf seçimi ve bitmiş videoya bakma, video başına süreyi ve Claude kullanımını artırır.
- Mevcut veritabanı korunmalı: eski videolar kaybolmadan yeni yapıya taşınır.
- Otomasyon açıkken geliştirme yapılıyor; çalışan panele ve veriye dokunulmaz.

## Kararlar

| Soru | Karar | Tarih |
|---|---|---|
| Gruplama | Konu > Seri > Bölüm; ayrıca etiketler | 31 Aralık 2026 |
| Arayüz | Konular sol menüde; onay ekranında solda liste, sağda video | 31 Aralık 2026 |
| Video kalitesi | Telifsiz fotoğraf, harita ve rota, istek takibi ve son izleme, konuya özel görünüm (dördü de) | 31 Aralık 2026 |
| Çok videolu istek | Sormadan bölümlere ayrılıp üretilir, istenmeyen bölüm seri sayfasından çıkarılır | 31 Aralık 2026 |

## Kapsam dışı (backlog)

- İzlenme sonuçlarına göre konu ve anlatım öğrenme (yayınlanmış video birikince).
- Serileri YouTube oynatma listesine ekleme.
