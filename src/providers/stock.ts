import { remembered } from "../core/cache";
import { openJson } from "../core/net";
import { secret } from "../core/secrets";
import { openLicense, strip, type Candidate } from "./photos";

/** Kurguda 1080x1920'ye kırpılınca bulanıklaşmayacak kadar büyük görüntüler. */
const sharp = (w: number, h: number) => h >= 1080 && w >= 608;

const pexels = (p: string, q: string) => openJson(`https://api.pexels.com/${p}/search?${new URLSearchParams({ query: q, orientation: "portrait", per_page: "15" })}`, 2, { Authorization: secret("PEXELS_API_KEY")! });
export const pexelsVideos = remembered<Candidate>("px-v", async (q) => {
  if (!secret("PEXELS_API_KEY")) return [];
  const r = await pexels("videos", q);
  return (r.videos as any[]).flatMap((v) => {
    const files = (v.video_files as any[]).filter((f) => f.file_type === "video/mp4" && f.height > f.width).sort((a, b) => a.width - b.width);
    const f = files.find((x) => x.width >= 1080) ?? files.filter((x) => x.width >= 720).at(-1);
    return f ? [{ kind: "video" as const, seconds: v.duration, id: `px:v${v.id}`, title: words(v.url), url: f.link, preview: v.image, width: f.width, height: f.height, author: v.user.name, license: "Pexels lisansı", page: v.url, source: "Pexels" }] : [];
  });
});
export const pexelsPhotos = remembered<Candidate>("px-p", async (q) => {
  if (!secret("PEXELS_API_KEY")) return [];
  const r = await pexels("v1", q);
  return (r.photos as any[]).filter((p) => sharp(p.width, p.height)).map((p) => ({ kind: "image" as const, id: `px:p${p.id}`, title: p.alt || words(p.url), url: p.src.large2x, preview: p.src.medium, width: p.width, height: p.height, author: p.photographer, license: "Pexels lisansı", page: p.url, source: "Pexels" }));
});
const words = (url: string) => decodeURIComponent(String(url ?? "").split("/").filter(Boolean).at(-1) ?? "").replace(/-?\d+$/, "").replace(/-/g, " ");

const pixabay = (p: string, q: string, o: Record<string, string>) => openJson(`https://pixabay.com/api/${p}?${new URLSearchParams({ key: secret("PIXABAY_API_KEY")!, q: q.slice(0, 100), safesearch: "true", per_page: "20", ...o })}`, 2);
/** Yapay zeka ürünü olanlar gerçek görüntü sayılmaz; sitenin düşük kaliteli dediği sona kalır. */
const real = (hits: any[]) => hits.filter((x) => !x.isAiGenerated).sort((a, b) => Number(Boolean(a.isLowQuality)) - Number(Boolean(b.isLowQuality)));
export const pixabayVideos = remembered<Candidate>("pb-v", async (q) => {
  if (!secret("PIXABAY_API_KEY")) return [];
  const r = await pixabay("videos/", q, {});
  return real(r.hits).flatMap((v) => {
    const files = [v.videos.small, v.videos.medium, v.videos.large].filter((x) => x?.url && sharp(x.width, x.height));
    // Yatay kayıt dikey ekrana büyütülerek kırpılır; 1080 satırlık kopya bulanık kalır.
    const f = files.find((x) => x.height >= 1440 && x.size < 60e6) ?? files[0];
    return f ? [{ kind: "video" as const, seconds: v.duration, id: `pb:v${v.id}`, title: v.tags, url: f.url, preview: f.thumbnail, width: f.width, height: f.height, author: v.user, license: "Pixabay lisansı", page: v.pageURL, source: "Pixabay" }] : [];
  });
});
export const pixabayPhotos = remembered<Candidate>("pb-p", async (q) => {
  if (!secret("PIXABAY_API_KEY")) return [];
  const r = await pixabay("", q, { image_type: "photo", orientation: "vertical" });
  return real(r.hits).filter((p) => sharp(p.imageWidth, p.imageHeight)).map((p) => ({ kind: "image" as const, id: `pb:p${p.id}`, title: p.tags, url: p.largeImageURL, preview: p.webformatURL, width: p.imageWidth, height: p.imageHeight, author: p.user, license: "Pixabay lisansı", page: p.pageURL, source: "Pixabay" }));
});

const MOST_BYTES = 120e6;
/** Anahtar istemeyen tek video kaynağı. Uzun kayıtların yalnız küçük kopyası indirilir. */
export const commonsVideos = remembered<Candidate>("wm-v", async (q) => {
  const r = await openJson(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
    action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrlimit: "30", gsrsearch: `${q} filetype:video`,
    prop: "videoinfo", viprop: "url|size|mime|extmetadata|derivatives", viurlwidth: "500", viextmetadatafilter: "License|LicenseShortName|Artist|Attribution|Restrictions",
  })}`);
  return (Object.values(r.query?.pages ?? {}) as any[]).sort((a, b) => a.index - b.index).flatMap((p) => {
    const i = p.videoinfo?.[0], m = i?.extmetadata ?? {}, license = openLicense(m.License?.value || m.LicenseShortName?.value || "");
    if (!i || !license || m.Restrictions?.value || !sharp(i.width, i.height) || !(i.duration >= 4) || !i.thumburl) return [];
    const copies = [...(i.derivatives ?? []).map((d: any) => ({ url: d.src, width: d.width, height: d.height, bytes: ((d.bandwidth ?? 8e6) * i.duration) / 8 })), { url: i.url, width: i.width, height: i.height, bytes: i.size }];
    const f = copies.filter((c) => sharp(c.width, c.height) && c.bytes < MOST_BYTES).sort((a, b) => a.bytes - b.bytes)[0];
    return f ? [{
      kind: "video" as const, seconds: i.duration, middle: true, id: `wm:${p.pageid}`, title: String(p.title).replace(/^File:|\.\w+$/g, ""), url: f.url, preview: i.thumburl, width: f.width, height: f.height, license, source: "Wikimedia Commons",
      author: strip(m.Attribution?.value || m.Artist?.value || "").slice(0, 60) || "Bilinmiyor", page: `https://commons.wikimedia.org/?curid=${p.pageid}`,
    }] : [];
  });
});
