"use server";
import { addPart, cleanTags, continueVideo } from "@/src/pipeline/plan";
import { atomic, channel, createSeries, createTopic, createVideo, db, deleteSeries, deleteTopic, log, moveSeries, moveVideo, removePart, series, topic, topics, updateSeries, updateTopic, updateVideo, video } from "@/src/core/db";
import { THEMES, type Theme } from "@/src/core/types";
import { act, fail, formId as id, str, whole, type Result } from "./act";

const COLORS = ["#E4572E", "#2A9D8F", "#4C6FFF", "#C2368F", "#6FA61C", "#F08A24", "#7B5CD6", "#FFD23F"];
const theTopic = (n: number) => topic(n) ?? fail("Konu bulunamadı, sayfayı yenileyin.");
const theSeries = (n: number) => series(n) ?? fail("Seri bulunamadı, sayfayı yenileyin.");

/** İstek yazılırsa seri açılır ve Claude bölümlere ayırır; boşsa tek video sıraya girer, konusunu sistem seçer. */
export const requestVideos = async (f: FormData): Promise<Result> => act(() => {
  const t = theTopic(Number(f.get("topic_id"))), text = str(f, "request");
  if (text.length > 2000) fail("İstek en çok 2000 karakter olabilir.");
  if (!text) { createVideo(t.id); return "Video sıraya alındı, konusunu sistem seçecek."; }
  createSeries(t.id, text.replace(/\s+/g, " ").slice(0, 60), text, "bekliyor");
  return "İstek alındı, birazdan bölümlerine ayrılıp sıraya girecek.";
});
export const addTopic = async (f: FormData): Promise<Result> => act(() => {
  const name = str(f, "name"), ch = channel(Number(f.get("channel_id")));
  if (!name) fail("Konu adı boş olamaz.");
  if (name.length > 40) fail("Konu adı en çok 40 karakter olabilir.");
  if (topics(ch.id).some((t) => t.name.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr"))) fail("Bu adda bir konu zaten var.");
  const theme = str(f, "theme") as Theme, tid = createTopic(ch.id, name, str(f, "prompt"));
  // Menüde ve videolarda ayırt edilsin diye kanalda kullanılmayan bir renkle başlar.
  const used = topics(ch.id).map((t) => t.accent ?? ch.accent);
  updateTopic(tid, { theme: THEMES.includes(theme) ? theme : "enerjik", accent: COLORS.find((c) => !used.includes(c)) ?? COLORS[tid % COLORS.length] });
  return { ok: `${name} konusu açıldı.`, go: `/konu/${tid}` };
});
export const saveTopic = async (f: FormData): Promise<Result> => act(() => {
  const t = theTopic(id(f)), name = str(f, "name");
  if (!name) fail("Konu adı boş olamaz.");
  if (name.length > 40) fail("Konu adı en çok 40 karakter olabilir.");
  if (topics(t.channel_id).some((x) => x.id !== t.id && x.name.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr"))) fail("Bu adda bir konu zaten var.");
  const own = Boolean(str(f, "min_seconds") || str(f, "max_seconds"));
  const min = own ? whole(f, "min_seconds", "En kısa süre", 10, 170) : null, max = own ? whole(f, "max_seconds", "En uzun süre", 15, 180) : null;
  if (min !== null && max !== null && max < min + 5) fail("En uzun süre, en kısa süreden en az 5 saniye fazla olmalı.");
  const theme = str(f, "theme") as Theme, voice = str(f, "voice_name"), accent = str(f, "accent");
  updateTopic(t.id, {
    name, prompt: str(f, "prompt"), theme: THEMES.includes(theme) ? theme : t.theme, daily: f.get("daily") === "1",
    voice_name: /^[MF][1-5]$/.test(voice) ? voice : null, accent: f.get("own_accent") === "1" && /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : null, min_seconds: min, max_seconds: max,
  });
  return "Konu kaydedildi, sıradaki videodan itibaren geçerli.";
});
export const removeTopic = async (f: FormData): Promise<Result> => act(() => {
  const t = theTopic(id(f)), to = deleteTopic(t.id) ?? fail("Kanalın tek konusu silinemez.");
  return { ok: `${t.name} silindi, içindekiler ${to.name} konusuna taşındı.`, go: `/konu/${to.id}` };
});

export const saveSeries = async (f: FormData): Promise<Result> => act(() => {
  const s = theSeries(id(f)), name = str(f, "name"), to = theTopic(Number(f.get("topic_id")));
  if (!name) fail("Seri adı boş olamaz.");
  if (theTopic(s.topic_id).channel_id !== to.channel_id) fail("Seri başka kanala taşınamaz.");
  const requirements = [...new Set(str(f, "requirements").split("\n").map((x) => x.replace(/^[-•*]\s*/, "").trim()).filter(Boolean))].slice(0, 15);
  updateSeries(s.id, { name: name.slice(0, 80), requirements });
  if (to.id !== s.topic_id) moveSeries(s.id, to.id);
  return "Seri kaydedildi.";
});
export const removeSeries = async (f: FormData): Promise<Result> => act(() => {
  const s = theSeries(id(f));
  if (!deleteSeries(s.id)) fail("Bölümü olan seri silinemez.");
  return { ok: "Seri silindi.", go: `/konu/${s.topic_id}` };
});
export const replan = async (f: FormData): Promise<Result> => act(() => {
  const n = db().prepare("UPDATE series SET plan = 'bekliyor', attempts = 0, retry_at = NULL, error = NULL WHERE id = ? AND plan <> 'hazir'").run(id(f)).changes;
  return n ? "İstek yeniden sıraya alındı." : fail("Bu istek zaten planlandı.");
});
export const nextPart = async (f: FormData): Promise<Result> => act(() => {
  const wish = str(f, "wish");
  if (wish.length > 500) fail("Bölüm isteği en çok 500 karakter olabilir.");
  const vid = Number(f.get("video_id"));
  if (vid) {
    const v = video(vid) ?? fail("Video bulunamadı."), made = video(continueVideo(v, wish))!;
    return { ok: `${made.part}. bölüm sıraya alındı.`, go: `/seri/${made.series_id}` };
  }
  const s = theSeries(id(f));
  if (s.plan !== "hazir") fail("Seri henüz planlanmadı.");
  return `${video(atomic(() => addPart(s, wish)))!.part}. bölüm sıraya alındı.`;
});
export const dropPart = async (f: FormData): Promise<Result> => act(() => {
  const v = video(id(f));
  return removePart(id(f)) ? { ok: "Bölüm çıkarıldı.", go: v?.series_id ? `/seri/${v.series_id}` : `/konu/${v?.topic_id}` } : fail("Üretimi başlamış video çıkarılamaz; reddedebilirsiniz.");
});

/** Yer: "k:5" konu içinde tekil video, "s:3" bir serinin sonu. */
export const organizeVideo = async (f: FormData): Promise<Result> => act(() => {
  const v = video(id(f)) ?? fail("Video bulunamadı."), [kind, raw] = str(f, "place").split(":"), n = Number(raw);
  const s = kind === "s" ? theSeries(n) : null, t = theTopic(s ? s.topic_id : n);
  if (t.channel_id !== v.channel_id) fail("Video başka kanala taşınamaz.");
  moveVideo(v.id, t.id, s?.id ?? null);
  updateVideo(v.id, { tags: cleanTags(str(f, "tags").split(/[,\n]+/)) });
  log("bilgi", `Yeri güncellendi: ${t.name}${s ? ` / ${s.name}` : ""}`, v.id);
  return "Yer ve etiketler kaydedildi.";
});
