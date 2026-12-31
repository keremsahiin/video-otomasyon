import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { openJson } from "../core/net";
import type { MapData, Place, Theme } from "../core/types";

/** OpenFreeMap verisi için zorunlu ibareler. */
export const MAP_SCREEN = "© OpenMapTiles  Data from OpenStreetMap";
export const MAP_CREDIT = "Harita: © OpenMapTiles, © OpenStreetMap katkıda bulunanlar (openstreetmap.org/copyright)";

const W = 1080, H = 1920;
/** İğnelerin sığacağı alan: üstte başlık, altta altyazı, sağda platform düğmeleri kalır. */
const BOX = { x: 130, y: 600, w: 700, h: 600 };
const COLORS: Record<Theme, { land: string; green: string; water: string; minor: string; major: string; border: string }> = {
  enerjik: { land: "#1b2027", green: "#212b2a", water: "#0b0f14", minor: "#2a323b", major: "#434e5a", border: "#6b7885" },
  arsiv: { land: "#e9ddc3", green: "#dccfa8", water: "#b7c4b8", minor: "#dccca9", major: "#c2a878", border: "#8d6e46" },
  sade: { land: "#edf0f2", green: "#dbe8dc", water: "#b9d3e4", minor: "#fbfcfd", major: "#ffffff", border: "#8b98a5" },
};
const rad = Math.PI / 180;
export const km = (a: Pick<Place, "lat" | "lon">, b: Pick<Place, "lat" | "lon">) =>
  6371 * Math.hypot((b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad), (b.lat - a.lat) * rad);
const mx = (lon: number) => (lon + 180) / 360;
const my = (lat: number) => { const s = Math.sin(Math.max(-85, Math.min(85, lat)) * rad); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };

const fold = (s: string) => s.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const tokens = (s: string) => fold(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
/** Başlık aranan yerin adı mı: aranan kelimelerin çoğu başlıkta geçmeli. */
export const sameName = (wanted: string, title: string) => {
  const w = tokens(wanted), t = tokens(title);
  return w.length > 0 && w.filter((x) => t.some((y) => y.startsWith(x.slice(0, 5)) || x.startsWith(y))).length / w.length > 0.5;
};

type Hit = { title: string; lat: number; lon: number };
async function lookup(host: string, name: string): Promise<Hit[]> {
  const wikidata = host === "www.wikidata.org";
  const r = await openJson(`https://${host}/w/api.php?${new URLSearchParams({ action: "query", format: "json", generator: "search", gsrsearch: name, gsrlimit: "10", colimit: "10", prop: wikidata ? "coordinates|entityterms" : "coordinates", ...(wikidata ? { wbetterms: "label|alias", wbetlanguage: "tr" } : {}) })}`);
  return (Object.values(r.query?.pages ?? {}) as any[]).filter((p) => p.coordinates?.[0]).sort((a, b) => a.index - b.index)
    .map((p) => ({ title: wikidata ? [...(p.entityterms?.label ?? []), ...(p.entityterms?.alias ?? [])].join(" ") : p.title, lat: p.coordinates[0].lat, lon: p.coordinates[0].lon }));
}
/** Senaristin verdiği konum tek başına yeterli sayılmaz: Vikipedi veya Vikiveri'deki kayıtla doğrulanır.
 *  Adı tutan yakın kayıt varsa onun konumu, yalnız o adı anan çok yakın bir kayıt varsa verilen konum kullanılır. */
export async function locate(p: Place, tolerance: number): Promise<Place | null> {
  let supported = false, reached = false, error: unknown;
  for (const host of ["tr.wikipedia.org", "www.wikidata.org", "en.wikipedia.org"]) {
    try {
      const hits = (await lookup(host, p.name)).map((h) => ({ ...h, d: km(p, h) })).filter((h) => h.d <= tolerance).sort((a, b) => a.d - b.d);
      reached = true;
      const named = hits.find((h) => sameName(p.name, h.title));
      if (named) return { name: p.name, lat: named.lat, lon: named.lon };
      if (hits[0]?.d <= 0.5) supported = true;
    } catch (e) { error = e; }
  }
  if (!reached) throw error;
  return supported ? p : null;
}

/** Gerçek yürüyüş yolu. Yol kuş uçuşunun iki katını aşarsa veya noktadan uzakta başlarsa doğrudan çizgi çizilir. */
async function walk(a: Place, b: Place): Promise<{ line: [number, number][]; km: number; real: boolean }> {
  const straight = { line: [[a.lon, a.lat], [b.lon, b.lat]] as [number, number][], km: km(a, b), real: false };
  try {
    await new Promise((r) => setTimeout(r, 700));
    const r = await openJson(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${a.lon},${a.lat};${b.lon},${b.lat}?overview=full&geometries=geojson`, 2);
    const way = r.routes?.[0], line = way?.geometry?.coordinates as [number, number][] | undefined;
    if (!line || line.length < 2) return straight;
    const end = (c: [number, number], p: Place) => km({ lon: c[0], lat: c[1] }, p);
    if (way.distance / 1000 > straight.km * 2 || end(line[0], a) > 0.3 || end(line.at(-1)!, b) > 0.3) return straight;
    return { line: [[a.lon, a.lat], ...line, [b.lon, b.lat]], km: way.distance / 1000, real: true };
  } catch { return straight; }
}

type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** Yer adları birbirinin ve iğnelerin üstüne binmeyen ilk yere konur. */
export function placeLabels(points: { name: string; x: number; y: number }[]) {
  const pins = points.map((p) => ({ x: p.x - 36, y: p.y - 36, w: 72, h: 72 }));
  const done: Box[] = [];
  return points.map((p, i) => {
    const w = Math.min(460, (p.name.length + 2) * 23 + 44), h = 64;
    const options = [0, -66, 66, -112, 112, -158, 158].flatMap((dy) => (["left", "right"] as const).map((align) => ({ align, x: align === "left" ? p.x + 46 : p.x - 46 - w, y: p.y - h / 2 + dy, w, h })));
    const cost = (o: Box) => 3 * done.reduce((n, b) => n + overlap(o, b), 0) + 2 * pins.reduce((n, b, k) => n + (k === i ? 0 : overlap(o, b)), 0) + 400 * (Math.max(0, 40 - o.x) + Math.max(0, o.x + o.w - 1000)) + 200 * Math.max(0, o.y + h - 1300) + Math.abs(o.y + h / 2 - p.y);
    const best = options.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    done.push(best);
    return { x: Math.round(best.x), y: Math.round(best.y), w: Math.round(w), align: best.align };
  });
}

export async function drawMap(wanted: Place[], route: "yuruyus" | "cizgi" | "yok", theme: Theme): Promise<{ svg: string; map: MapData; missing: string[] }> {
  const spread = Math.max(0, ...wanted.flatMap((a) => wanted.map((b) => km(a, b))));
  const tolerance = wanted.length < 2 ? 30 : Math.min(60, Math.max(3, spread * 0.3));
  const places: (Place & { no: number })[] = [], missing: string[] = [];
  // Numara istenen sıradan gelir: bir durak çizilemese de ötekiler sahnelerde söylenen numarayı korur.
  for (const [i, p] of wanted.entries()) { const l = await locate(p, tolerance); if (l) places.push({ ...l, no: i + 1 }); else missing.push(p.name); }
  if (!places.length || (route !== "yok" && places.length < 2)) throw new Error(`Haritadaki yerlerin konumu doğrulanamadı: ${missing.join(", ")}`);

  const legs: { line: [number, number][]; km: number; real: boolean }[] = [];
  if (route !== "yok") for (let i = 1; i < places.length; i++) {
    const [a, b] = [places[i - 1], places[i]];
    legs.push(route === "yuruyus" && km(a, b) < 8 ? await walk(a, b) : { line: [[a.lon, a.lat], [b.lon, b.lat]], km: km(a, b), real: false });
  }

  const xs = places.map((p) => mx(p.lon)), ys = places.map((p) => my(p.lat));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Tek nokta veya çok yakın noktalar için sokak düzeyinden daha fazla yaklaşılmaz.
  const k = Math.min(BOX.w / Math.max(x1 - x0, 1e-9), BOX.h / Math.max(y1 - y0, 1e-9), 512 * 2 ** (wanted.length < 2 ? 12.5 : 15.2));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const X = (x: number) => (x - cx) * k + BOX.x + BOX.w / 2, Y = (y: number) => (y - cy) * k + BOX.y + BOX.h / 2;

  const pins = places.map((p, i) => ({ no: p.no, name: p.name, x: Math.round(X(xs[i])), y: Math.round(Y(ys[i])) }));
  const px = legs.map((l) => l.line.map(([lo, la]) => [X(mx(lo)), Y(my(la))] as [number, number]));
  const lengths = px.map((l) => l.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0));
  const total = lengths.reduce((a, b) => a + b, 0) || 1;
  const labels = placeLabels(pins);
  const map: MapData = {
    pins: pins.map((p, i) => ({ ...p, label: labels[i], at: legs.length ? lengths.slice(0, i).reduce((a, b) => a + b, 0) / total : i / pins.length })),
    route: px.length ? `M${px.flat().map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}` : null,
    km: legs.length && legs.every((l) => l.real) ? legs.reduce((n, l) => n + l.km, 0) : null,
  };

  const z = Math.max(0, Math.min(14, Math.round(Math.log2(k / 512)))), n = 2 ** z, c = COLORS[theme];
  const inv = (sx: number, sy: number) => [((sx - BOX.x - BOX.w / 2) / k + cx) * n, ((sy - BOX.y - BOX.h / 2) / k + cy) * n];
  const [tx0, ty0] = inv(0, 0).map(Math.floor), [tx1, ty1] = inv(W, H).map(Math.floor);
  const url = (await openJson("https://tiles.openfreemap.org/planet")).tiles[0] as string;
  const jobs: { tx: number; ty: number }[] = [];
  for (let tx = tx0; tx <= tx1; tx++) for (let ty = Math.max(0, ty0); ty <= Math.min(n - 1, ty1); ty++) jobs.push({ tx, ty });
  if (jobs.length > 80) throw new Error("Harita alanı çok büyük");
  const drawn: string[] = [];
  const tile = async ({ tx, ty }: { tx: number; ty: number }) => {
    const wrapped = ((tx % n) + n) % n;
    let res: Response | null = null;
    for (let i = 0; i < 3 && !res?.ok; i++) {
      if (i) await new Promise((r) => setTimeout(r, i * 1500));
      res = await fetch(url.replace("{z}", String(z)).replace("{x}", String(wrapped)).replace("{y}", String(ty)), { headers: { "user-agent": "video-tool/1.0" }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
    }
    if (!res?.ok) throw new Error(`Harita verisi alınamadı (${res?.status ?? "bağlantı yok"})`);
    const t = new VectorTile(new PbfReader(new Uint8Array(await res.arrayBuffer())));
    const d = (layer: string, keep: (p: Record<string, any>, type: number) => unknown, close: boolean) => {
      const l = t.layers[layer];
      let out = "";
      for (let i = 0; l && i < l.length; i++) {
        const f = l.feature(i);
        if (!keep(f.properties, f.type)) continue;
        for (const ring of f.loadGeometry()) out += `M${ring.map((q) => `${X((tx + q.x / f.extent) / n).toFixed(1)} ${Y((ty + q.y / f.extent) / n).toFixed(1)}`).join("L")}${close ? "Z" : ""}`;
      }
      return out;
    };
    const area = (fill: string, p: string) => (p ? `<path d="${p}" fill="${fill}" fill-rule="evenodd"/>` : "");
    const line = (color: string, w: number, p: string, dash = "") => (p ? `<path d="${p}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${dash}/>` : "");
    const road = Math.max(1, 2 ** (Math.log2(k / 512) - 13));
    // Parçalar kenarlarında birbirinin üstüne taşar; her biri kendi karesine kırpılmazsa birleşim izi kalır.
    const id = `k${tx}_${ty}`, x = X(tx / n), y = Y(ty / n), s = k / n;
    drawn.push(`<clipPath id="${id}"><rect x="${x - 0.4}" y="${y - 0.4}" width="${s + 0.8}" height="${s + 0.8}"/></clipPath><g clip-path="url(#${id})">` +
      area(c.green, d("landcover", (p, ty) => ty === 3 && ["wood", "grass"].includes(p.class), true)) + area(c.green, d("park", (_, ty) => ty === 3, true)) + area(c.water, d("water", () => true, true)) +
      (z >= 12 ? line(c.minor, 2.4 * road, d("transportation", (p) => ["tertiary", "minor"].includes(p.class), false)) : "") +
      line(c.major, z >= 11 ? 4.5 * road : 1.6, d("transportation", (p) => (z >= 11 ? ["motorway", "trunk", "primary", "secondary"] : z >= 7 ? ["motorway", "trunk"] : []).includes(p.class), false)) +
      line(c.border, 2.5, d("boundary", (p) => p.admin_level === 2 && !p.maritime, false), ' stroke-dasharray="10 8"') + "</g>");
  };
  for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map(tile));
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${c.land}"/>${drawn.join("")}</svg>`, map, missing };
}
