# 004 Video servisi ve Codex: Analiz

Durum: bitti, 1 Ocak 2027

## Fikir
Kullanıcı: "video üreten yapay zeka servisi bağlayalım. … video üretiminde codex'i de kullanmak için uygulama içinde codex login yapıp onu arka planda video üretimi için kullanmak istiyorum yapabilir miyiz?"

## Cevap
| Soru | Sonuç | Dayanak |
|---|---|---|
| Codex video üretir mi? | Hayır. OpenAI'nin video modeli (Sora 2) ve Videos API 24 Eylül 2026'da kapandı, yerine gelen yok | [OpenAI](https://developers.openai.com/api/docs/deprecations) |
| Codex görsel üretir mi? | Evet, `gpt-image-2` ile. ChatGPT aboneliğinin Codex hakkından düşer; benzer görselsiz işe göre hakkı 3-5 kat hızlı tüketir. Ücretsiz planda yok | [Görsel üretimi](https://learn.chatgpt.com/docs/image-generation), [limitler](https://learn.chatgpt.com/codex/pricing) |
| Uygulama içinden giriş olur mu? | Evet, `codex app-server` ile. Boş bir klasörde denendi: giriş adresi geldi, iptal edildi | [App server](https://learn.chatgpt.com/docs/app-server) |
| Buna izin var mı? | Yerel veya açık kaynak uygulamada kullanılabiliyor; ticari veya barındırılan hizmette yasak. OpenAI yeni "Sign in with ChatGPT" yoluna geçilmesini öneriyor, ama o yol görsel üretimini desteklemiyor | [App server, Auth](https://learn.chatgpt.com/docs/app-server), [sınırlar](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) |

## Gerçek deneme (1 Ocak 2027, kullanıcının Codex girişiyle)
- Bilgisayardaki Codex 0.136.0 güncel modellerle çalışmıyor ("model is not supported"). Geçici klasördeki 0.180.0 aynı girişle çalıştı.
- İki görsel (stat arka planı ve saydam arka planlı top) 33 ve 47 saniyede çıktı, 1024 x 1536. 5 saatlik hak %4'ten %5'e çıktı, haftalık hak %6'da kaldı. Göstergeler yuvarlak olduğu için gerçek tüketim uzun denemede ölçülecek.
- İki katman ayrı hareket ettirilerek 4 saniyelik klip kuruldu; top temiz kesilmiş ve hareket inandırıcı.

## Video servisi seçenekleri (1 Ocak 2027, elendi)
| Servis | Fiyat | Dikey 9:16 | Klip süresi | Not |
|---|---|---|---|---|
| Google Gemini Omni 1.2 Flash | 720p saniyesi yaklaşık 0,07 $, 1080p 0,104 $ | Var | 3-15 sn, tam saniye | Türkiye'de açık. Ücretsiz katmanda yok; ön ödeme genelde en az 5 $. Metinden ve görselden video |
| Kling 3.0 Standard (fal.ai) | Sessiz saniyesi 0,084 $ | İlk karenin oranı; denenmedi | 3-15 sn | Yalnız bu uç görselden video. Aynı anahtarla başka modeller de açılır |

Google'ın eski modeli Veo 3.1, Gemini API'de 22 Ekim 2026'da kapandı. Kaynaklar: [Omni](https://ai.google.dev/gemini-api/docs/omni), [Google fiyat](https://ai.google.dev/gemini-api/docs/pricing), [fal.ai Kling](https://fal.ai/models/fal-ai/kling-video/v3/standard/image-to-video).

## Projeye etkisi
- `src/providers/visuals.ts`: video servisi ve Codex görseli eklenir. `src/pipeline/produce.ts` `addFootage` yeni türü dosya önbelleğiyle işler; aynı klip iki kez ücretlenmemeli.
- `src/pipeline/script.ts`: yeni sahne türü (yapay zeka videosu), klip sayısı sınırı, `usableStyles` bağlantı kontrolü. `gorsel` için Codex girişi de yeterli sayılır.
- `remotion/Short.tsx` hareketli görüntüyü zaten oynatıyor; klip sahneden kısaysa döngü yerine tam süre istenmeli.
- Bağlantılar sayfası: Codex durumu, kalan hak ve giriş yoksa "Codex'e gir". Kanal ayarları: görseli kim çizer, video başına sahne sayısı.
- `@openai/codex` proje bağımlılığı olur (kurulu hâli yaklaşık 390 MB). Bilgisayardaki Codex 0.136.0 değiştirilmez.

## Riskler
- Codex bir kod ajanıdır; dosya ve komut izni en aza indirilmeli, web metni ona talimat olarak gitmemeli.
- Codex hakkı dolunca üretim durmamalı: başka görsel yola veya yazılı sahneye geçilir.
- Codex içerik süzgeci bazı istekleri reddedebilir. Futbolcu gibi gerçek kişiler istenmemeli.
- Uydurma görüntü gerçek olay gibi sunulmamalı; YouTube, Instagram ve TikTok için yapay zeka bilgisi korunur.
- Yarıda kalan üretim aynı klibi yeniden ücretlendirmemeli.

## Sorular ve kararlar
| Soru | Karar | Tarih |
|---|---|---|
| Ücretli video servisi | Yok. Kullanıcı: "paralı bi ürün kullanmayacağız claude ve codex üyeliklerim hariç". Google ve Kling elendi | 1 Ocak 2027 |
| Codex'in işi | Sahne görsellerini ve videonun ilk karesini çizer; senaryoyu Claude yazmaya devam eder | 1 Ocak 2027 |
| Codex girişi | Bilgisayardaki mevcut giriş kullanılır | 1 Ocak 2027 |

| Hareketin kaynağı | Codex sahneyi iki katman çizer, hareketi Remotion bu bilgisayarda kurar. Açık kaynak video modelleri elendi: Mac'te 16 GB bellek var, bulunan tahmin 32 GB istiyor | 1 Ocak 2027 |

## Kapsam dışı
Ücretli video servisleri (Google Omni, Kling, Runway). İnsan yürümesi gibi gerçek hareket: katmanlı yöntemle yapılamaz.
