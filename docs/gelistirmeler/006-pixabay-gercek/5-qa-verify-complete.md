# 006 Pixabay ile gerçek görüntü: QA + verify + complete

Durum: tamamlandı

## QA

| Ekran | Öğe | Beklenen | Sonuç |
|---|---|---|---|
| Bağlantılar | Pixabay anahtarı | Gerçek anahtar "kayıtlı" görünür, değeri gösterilmez | Geçti |
| Bağlantılar | "Pixabay tek başına yeter" açıklaması | 1360 ve 390 pikselde taşmaz, tarayıcı hatası yok | Geçti |
| Üretim | 6 gerçek arama, temiz bellekle iki kez | Bütün sahneler gerçek görüntüyle dolar | Geçti, 12/12 |
| Üretim | Yapay zeka görselleri, video boyutu | Elenir; 60 MB altındaki 1440 satırlık kopya seçilir | Geçti |
| Video | Kaynak yazısı ile başlık, açılış yazısı, 4 satırlık liste, 5 satırlık zaman çizelgesi | Birbirine değmez (3 tasarım) | Geçti |
| Üretim | Şampiyonlar Ligi isteği baştan sona gerçek üretim | 30,0 sn, eksik şart yok | Geçti, 22 şartın 21'i karşılandı, 1'i ölçülemiyor |

## Verify

Kod `0f867fc` kaydında dondurulduktan sonra koşuldu (1 Ocak 2027).

| Komut | Sonuç |
|---|---|
| `pnpm tipler` | Hatasız |
| `pnpm test` | 73/73 |
| `pnpm e2e` | 66/66, atlanan yok |

## Yapılmayan testler

- Pexels gerçek anahtarla denenmedi; site yeni anahtar vermiyor (backlog).

## Complete

v1.3.1, 1 Ocak 2027.
