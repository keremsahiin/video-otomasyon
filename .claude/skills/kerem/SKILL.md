---
name: kerem
description: Kullanıcı yeni bir özellik veya geliştirme istediğinde 5 aşamalı süreci (analiz, plan, build, review + triage, QA + verify + complete) baştan sona işletir. Kullanıcı /kerem yazdığında kullanılır.
argument-hint: "<özellik fikri>"
---

# Yeni geliştirme

Fikir: $ARGUMENTS

Fikir boşsa AskUserQuestion ile ne istendiğini sor. Kurallar `CLAUDE.md` içinde; burada sıra ve çıktılar var.

1. **Hazırlık:** `docs/README.md`, `docs/KARARLAR.md`, `docs/BACKLOG.md` ve `CHANGELOG.md` dosyalarını oku. Sıradaki numarayla `docs/gelistirmeler/NNN-kisa-ad/` klasörünü aç, `docs/sablon/` dosyalarını kopyala, `docs/README.md` tablosuna satır ekle. Git'te `NNN-kisa-ad` dalı aç.
2. **Analiz:** Fikri mevcut kodla ve gerçek kullanımla (üretilmiş videolar, kayıtlar) karşılaştır. Dokunulan yerleri, riskleri ve kendi önerilerini yaz. Açık kararları AskUserQuestion ile sor.
3. **Plan:** Her maddeyi nasıl doğrulanacağıyla birlikte yaz. Plan review'da artı ve eksileri çıkar, planı düzelt, onay al.
4. **Build:** Plana göre yaz. Sapma gerekirse sor ve kaydet.
5. **Review + triage:** Kodu incele, birim ve e2e testlerini koş, bulguları triage et, düzelt. Sıfır bulgulu tura kadar tekrarla.
6. **QA + verify + complete:** Her düğmeyi, yazıyı, onay adımını ve hata mesajını dene. Kod donunca tüm testleri son kez koş; bulgu çıkarsa 5. adıma dön.
7. **Sürüm:** `package.json` ve `CHANGELOG.md` sürümünü artır (yeni özellik: ortadaki sayı, yalnız düzeltme: son sayı, eskiyle uyumsuz değişiklik: ilk sayı). Dalı `main` ile birleştir, `vX.Y.Z` etiketini at, GitHub'a gönder. Repo herkese açık: göndermeden önce anahtar ve kişisel bilgi taraması yap.

Aşama dosyası iş yapılırken güncellenir. Sohbet yalnızca iş tamamlanınca durur; ertelenen her iş backloga yazılır.
