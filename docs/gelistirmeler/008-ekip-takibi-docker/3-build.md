# 008 Ekip takibi ve Docker: Build

Durum: bitti (1 Ocak 2027)

## Yapılanlar
| Plan maddesi | Sonuç | Dosyalar |
|---|---|---|
| 1, 2. İş kaydı | Her Claude çağrısı, seslendirme, kurgu, ölçüm ve Codex çizimi videosunun geçmişine yazılır; o anki uğraş canlı güncellenir | `src/core/trace.ts`, `src/providers/claude.ts`, `codex.ts`, `src/pipeline/*` |
| 3. Ayrı geçmiş | Değişiklik turu (`round`) ve taslak numarasıyla tutulur, eski kayıtlar silinmez | `src/core/db.ts`, `trace.ts` |
| 4. Ekranlar | `/ekip` ve `/videolar/N/ekip`; ana sayfa, video ve onay ekranından bağlantı | `app/crew.tsx`, `app/ekip`, `app/videolar/[id]/ekip`, `app/api/is` |
| 5. Durdur ve sürdür | Açık Claude oturumları, alt süreçler, kurgu ve çizim kesilir; biten ara dosyalar kalır | `trace.ts`, `run.ts`, `render.ts`, `src/worker/index.ts` |
| 6, 7. Yeniden yaptır ve not | İkisi de "yorum sahibine gider" yolunu kullanır; not tur sınırına takılmaz | `src/core/crew.ts`, `produce.ts`, `team.ts` |
| 8. Plan onayı | Kanal ayarında kapalı başlar; plan düzeltilip onaylanır veya toplantı yinelenir | `crew.ts`, `team.ts`, `app/kanal` |
| 9, 10. Docker ve veri | Tek imaj, iki servis, sağlık denetimi; veritabanı ilk açılışta denetlenerek taşınır | `Dockerfile`, `compose.yaml`, `docker/saglik.mjs`, `src/cli/hazirla.ts` |
| 11. Konteyner uyumu | Saat dilimi, tek işçi, kodla Codex girişi, Mac'teki servislere erişim | `codex.ts`, `custom.ts`, `app/baglantilar/codex.tsx` |
| 12. Baslat.command | Docker'ı açar, derler, başlatır, yardımcıyı kurar, paneli açar, penceresini kapatır | `Baslat.command` |
| 13. Mac yardımcısı | Bildirim, uyanık tutma, oturum açılınca Docker | `mac/`, `src/core/mac.ts`, `app/api/mac` |
| 14-16. Testler, deneme, belgeler | 4. ve 5. aşama dosyalarında | `tests/`, `README.md`, `CHANGELOG.md` |

## Plandan sapmalar
Yok. Testler hızlı koşsun diye plandaki `takip.e2e.ts` ikiye bölündü (`takip`, `takip-plan`), ekran denemeleri için `qa-ekip` eklendi.
