"use server";
import {
  channel, createChannel, createService, db, deleteChannel, deleteService, log, post, posts, service, setSetting, updateChannel, updatePost, updateVideo, video,
} from "@/src/core/db";
import { UserError } from "@/src/core/errors";
import { event } from "@/src/core/crew";
import { backup } from "@/src/core/maintenance";
import { ACCOUNT_KEYS, accountKey, isSecretKey, serviceKey, setSecret } from "@/src/core/secrets";
import { PLATFORMS, STYLES, type Platform, type Style } from "@/src/core/types";
import { CODEX, codexLimit, codexLogin, codexStatus } from "@/src/providers/codex";
import { checkBaseUrl, testService } from "@/src/providers/custom";
import { parseLink } from "@/src/publish/links";
import { connected } from "@/src/publish/platforms";
import { refreshVideoStatus } from "@/src/publish/run";
import { approve, cancelPlan, reschedule } from "@/src/publish/schedule";
import { act, fail, formId as id, str, whole } from "./act";

function saveTexts(f: FormData, vid: number) {
  const title = str(f, "title"), x = str(f, "x_text");
  if (!title) fail("Başlık boş olamaz.");
  if (title.length > 100) fail("Başlık en çok 100 karakter olabilir.");
  if (x.length > 270) fail("X metni en çok 270 karakter olabilir.");
  updateVideo(vid, { title, description: str(f, "description"), x_text: x, hashtags: str(f, "hashtags").split(/[\s,#]+/).filter(Boolean) });
}
export const reviewVideo = async (f: FormData) => act(() => {
  const v = video(id(f)) ?? fail("Video bulunamadı.");
  if (["uretiliyor", "durduruldu", "plan_bekliyor"].includes(v.status) || (v.status === "sirada" && v.revision)) fail("Video şu an yeniden üretiliyor, bitince düzenleyebilirsiniz.");
  saveTexts(f, v.id);
  if (str(f, "intent") !== "onayla") return "Metinler kaydedildi.";
  if (v.status !== "onay_bekliyor") fail("Bu video artık onay beklemiyor.");
  approve(v.id);
  return `Onaylandı, ${new Date(video(v.id)!.scheduled_at!).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} için planlandı.`;
});
export const rejectVideo = async (f: FormData) => act(() => {
  const n = db().prepare("UPDATE videos SET status = 'reddedildi', revision = NULL WHERE id = ? AND status IN ('onay_bekliyor', 'hata', 'sirada', 'durduruldu', 'plan_bekliyor')").run(id(f)).changes;
  return n ? "Video reddedildi." : fail("Bu video şu an reddedilemez.");
});
export const restoreVideo = async (f: FormData) => act(() => {
  const v = video(id(f));
  if (v?.status !== "reddedildi") fail("Video reddedilmiş değil.");
  // `step` doluysa değişiklik yarıda kalmıştır: eldeki video yeni metinle uyuşmaz, üretim tamamlanır.
  const ready = v!.file && !v!.step;
  updateVideo(v!.id, ready ? { status: "onay_bekliyor", error: null } : { status: "sirada", attempts: 0, retry_at: null, error: null });
  return ready ? "Video onay kuyruğuna döndü." : "Video yeniden sıraya alındı.";
});
export const reviseVideo = async (f: FormData) => act(() => {
  const wish = str(f, "revision");
  if (!wish) fail("Neyin değişmesini istediğinizi yazın.");
  const v = video(id(f));
  if (v?.status !== "onay_bekliyor") return fail("Bu video artık onay beklemiyor.");
  // İstek, son izlemenin denetleyeceği şartlara da eklenir.
  updateVideo(v.id, { status: "sirada", revision: wish, requirements: [...v.requirements, `Değişiklik isteği: ${wish}`], repaired: 0, attempts: 0, retry_at: null, error: null });
  event(v.id, "Değişiklik istediniz", wish, true);
  log("bilgi", `Değişiklik istendi: ${wish.slice(0, 120)}`, id(f));
  return "Değişiklik alındı, video yeniden üretiliyor.";
});
export const retryVideo = async (f: FormData) => act(() => {
  const n = db().prepare("UPDATE videos SET status = 'sirada', attempts = 0, retry_at = NULL, error = NULL WHERE id = ? AND status IN ('hata', 'sirada')").run(id(f)).changes;
  return n ? "Video yeniden sıraya alındı." : fail("Bu video şu an yeniden denenemez.");
});
export const saveChannel = async (f: FormData) => act(() => {
  const c = channel(id(f));
  const name = str(f, "name"), prompt = str(f, "prompt");
  if (!name) fail("Kanal adı boş olamaz.");
  if (!prompt) fail("Genel içerik promptu boş olamaz.");
  const min = whole(f, "min_seconds", "En kısa süre", 10, 170), max = whole(f, "max_seconds", "En uzun süre", 15, 180);
  if (max < min + 5) fail("En uzun süre, en kısa süreden en az 5 saniye fazla olmalı.");
  const styles = (f.getAll("styles") as Style[]).filter((s) => STYLES.includes(s));
  if (!styles.length) fail("En az bir video tarzı seçin.");
  const start = str(f, "publish_start"), end = str(f, "publish_end");
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end) || start >= end) fail("Yayın bitişi, başlangıcından sonra olmalı.");
  const text = Number(str(f, "text_service") || 0), image = Number(str(f, "image_service") || CODEX);
  if ((text && service(text)?.kind !== "metin") || (image > 0 && service(image)?.kind !== "gorsel") || image < CODEX) fail("Seçilen servis artık yok, sayfayı yenileyin.");
  updateChannel(c.id, {
    name, prompt, min_seconds: min, max_seconds: max, daily_count: whole(f, "daily_count", "Günlük video sayısı", 1, 20), styles,
    platforms: (f.getAll("platforms") as Platform[]).filter((p) => PLATFORMS.includes(p)), publish_start: start, publish_end: end,
    voice_provider: str(f, "voice_provider") === "elevenlabs" ? "elevenlabs" : "yerel",
    voice_name: /^[MF][1-5]$/.test(str(f, "voice_name")) ? str(f, "voice_name") : c.voice_name,
    accent: /^#[0-9a-fA-F]{6}$/.test(str(f, "accent")) ? str(f, "accent") : c.accent,
    music_volume: whole(f, "music_volume", "Müzik sesi", 0, 100) / 100, text_service: text, image_service: image, ai_scenes: whole(f, "ai_scenes", "Yapay zeka sahnesi sayısı", 1, 12), team: f.get("team") === "on", plan_approval: f.get("plan_approval") === "on",
  });
  return "Ayarlar kaydedildi, sıradaki videodan itibaren geçerli.";
});
export const addChannel = async (f: FormData) => act(() => {
  const name = str(f, "name"), prompt = str(f, "prompt");
  if (!name || !prompt) fail("Kanal adı ve içerik promptu gerekli.");
  createChannel(name, prompt);
  return `${name} kanalı açıldı. Günlük üretimi kapalı başlar.`;
});
export const removeChannel = async (f: FormData) => act(() => {
  if (!deleteChannel(id(f))) fail("Videosu olan veya tek kalan kanal silinemez. Günlük üretimini kapatabilirsiniz.");
  // Numara yeni bir kanala verilebilir; eski hesabın anahtarları kalırsa yeni kanal o hesaba paylaşır.
  for (const k of ACCOUNT_KEYS) setSecret(accountKey(id(f), k), "");
  return "Kanal silindi.";
});
export const toggleChannel = async (f: FormData) => act(() => {
  const field = str(f, "field"), on = f.get("value") === "1";
  if (field !== "production_on" && field !== "auto_publish") return fail("Bilinmeyen ayar.");
  updateChannel(id(f), { [field]: on });
  return `${field === "production_on" ? "Günlük üretim" : "Otomatik paylaşım"} ${on ? "açıldı" : "kapatıldı"}.`;
});

export const saveSecret = async (f: FormData) => act(() => {
  const key = str(f, "key");
  if (!isSecretKey(key)) return fail("Bilinmeyen anahtar.");
  setSecret(key, str(f, "value"));
  return str(f, "value") ? "Anahtar kaydedildi." : "Anahtar silindi.";
});
export const saveModels = async (f: FormData) => act(() => {
  for (const k of ["claude_model", "openai_image_model"]) {
    if (!/^[\w.:/-]*$/.test(str(f, k))) fail("Model adı yalnızca harf, rakam ve . : / - _ içerebilir.");
    setSetting(k, str(f, k));
  }
  return "Modeller kaydedildi.";
});
export const tryCodex = async (_: FormData) => act(async () => {
  const s = await codexStatus(true);
  if (!s.signedIn) return fail(s.error ?? "Codex girişi yok. “Codex'e gir” düğmesiyle girin.");
  return `Codex bağlı. ${s.usage.map((u) => `${u.name}: %${u.used}`).join(", ")} kullanıldı.`;
});
/** Codex girişi: kullanıcı OpenAI sayfasında bu kodu yazar, tarayıcının bu bilgisayara geri dönmesi gerekmez. */
export const startCodex = async (_: FormData) => act(async () => {
  await codexLogin().catch((e: Error) => fail(`Codex girişi başlatılamadı: ${e.message}`));
  return "Giriş kodu hazır.";
});
export const saveCodexLimit = async (f: FormData) => act(() => {
  setSetting("codex_sinir", String(whole(f, "limit", "Koruma sınırı", 5, 100)));
  return `Codex, hakkın %${codexLimit()} kadarı dolunca duracak.`;
});
export const addService = async (f: FormData) => act(() => {
  const name = str(f, "name"), model = str(f, "model"), kind = str(f, "kind");
  if (!name || !model) fail("Servis adı ve model gerekli.");
  if (kind !== "metin" && kind !== "gorsel") return fail("Servisin işini seçin.");
  const sid = createService({ name, model, kind, base_url: checkBaseUrl(str(f, "base_url")) });
  setSecret(serviceKey(sid), str(f, "key"));
  return `${name} eklendi. Kullanmak için Kanal ayarlarından seçin.`;
});
export const removeService = async (f: FormData) => act(() => {
  deleteService(id(f));
  setSecret(serviceKey(id(f)), "");
  return "Servis silindi. Kullanan kanallar varsayılan servise döndü.";
});
export const tryService = async (f: FormData) => act(() => testService(service(id(f)) ?? fail("Servis bulunamadı.")));

export const saveLink = async (f: FormData) => act(() => {
  const p = post(id(f)) ?? fail("Paylaşım bulunamadı.");
  if (p.status === "gonderiliyor") fail("Bu gönderi şu an paylaşılıyor, birazdan tekrar deneyin.");
  const link = str(f, "url") ? parseLink(p.platform, str(f, "url")) : { url: null, externalId: null };
  const fresh = p.status !== "yayinda";
  updatePost(p.id, {
    status: "yayinda", url: link.url, external_id: link.externalId ?? (link.url === p.url ? p.external_id : null), error: null, uncertain: 0, stats_at: null,
    ...(fresh ? { published_at: new Date().toISOString() } : {}),
  });
  refreshVideoStatus(p.video_id);
  return fresh ? "Paylaşıldı olarak işaretlendi." : "Link kaydedildi.";
});
export const retryPost = async (f: FormData) => act(() => {
  const p = post(id(f)) ?? fail("Paylaşım bulunamadı.");
  if (!connected(p.platform, video(p.video_id)!.channel_id)) fail("Bu hesap bağlı değil.");
  const n = db().prepare("UPDATE posts SET status = 'bekliyor', attempts = 0, retry_at = NULL, error = NULL, uncertain = 0, scheduled_at = max(scheduled_at, ?) WHERE id = ? AND status IN ('hata', 'elle')").run(new Date().toISOString(), p.id).changes;
  return n ? "Paylaşım sıraya alındı." : fail("Bu paylaşım şu an yeniden denenemez.");
});
export const changePlan = async (f: FormData) => act(() => {
  if (str(f, "intent") === "iptal") {
    const r = cancelPlan(id(f));
    if (r === "iptal_edilemez") fail("İptal edilecek bekleyen paylaşım kalmadı.");
    return r === "geri_alindi" ? "Plan iptal edildi, video onay kuyruğuna döndü." : "Bekleyen paylaşımlar iptal edildi. Yayına çıkanlar duruyor.";
  }
  const at = new Date(str(f, "at"));
  if (Number.isNaN(at.getTime())) fail("Tarih ve saat seçin.");
  return reschedule(id(f), at) ? "Paylaşım saati değişti." : fail("Saati değişecek bekleyen paylaşım yok.");
});

export const saveSystem = async (f: FormData) => act(() => {
  const field = str(f, "field"), on = f.get("value") === "1";
  if (field === "baslangic") { setSetting(field, on ? "1" : "0"); return on ? "Otomasyon artık oturum açılınca başlayacak." : "Otomatik başlatma kapatıldı."; }
  if (field !== "bildirim" && field !== "temizlik" && field !== "uyanik") return fail("Bilinmeyen ayar.");
  setSetting(field, on ? "1" : "0");
  return `${{ bildirim: "Bildirimler", temizlik: "Eski dosya temizliği", uyanik: "Uyanık tutma" }[field]} ${on ? "açıldı" : "kapatıldı"}.`;
});
export const backupNow = async () => act(() => { backup(true); return "Yedek alındı."; });
