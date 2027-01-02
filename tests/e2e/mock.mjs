// İşçiye önceden yüklenir: Claude'u ve dış servisleri taklit eder. Ses, kurgu ve veritabanı gerçektir.
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { execFileSync } from "node:child_process";

const dir = process.env.E2E_DIR;
const record = (o) => fs.appendFileSync(path.join(dir, "cagrilar.jsonl"), JSON.stringify(o) + "\n");
/** İstekteki "Seslendirme: “…”", "Ekran yazısı: …", "- şart" ve "N saniye" satırlarını ayırır. */
const wishOf = (wish) => {
  const scenes = [];
  for (const line of wish.split("\n")) {
    if (/^SAHNE \d/.test(line)) { const t = line.match(/(\d+)-(\d+)\. saniye/); scenes.push({ narration: "", texts: [], visual: "", start: t ? Number(t[1]) : null, end: t ? Number(t[2]) : null }); }
    const say = line.match(/^Seslendirme: “(.*)”/)?.[1], text = line.match(/^Ekran yazısı: (.*)/)?.[1];
    if (say) scenes.at(-1).narration = /ÇARPIT/.test(wish) ? `${say} uydurma` : say;
    if (text) scenes.at(-1).texts.push(text);
  }
  const sec = Number(wish.match(/(\d+) saniye/)?.[1]) || null;
  const palette = /neon yeşil/.test(wish) ? { background: "#050607", accent: "#39FF14", number: "#39ff14", text: null, mute: true } : null;
  const impossible = [...wish.matchAll(/^! (.*)$/gm)].map((m) => ({ requirement: m[1], kind: "telifli_goruntu" }));
  return { scenes, palette, impossible, min_seconds: sec, max_seconds: sec, requirements: [...wish.matchAll(/^- (.*)$/gm)].map((m) => m[1]) };
};
/** Ekip: toplantı, kağıt üstü inceleme, iki denetçi, izleyici, ses ve kurgu planı. Davranışı konudaki sözler seçer. */
const ROLES = ["fotograf", "video", "metin", "ses", "kurgu", "denetci1", "denetci2", "izleyici"];
const PEOPLE = { Selim: "planci", Defne: "metin", Deniz: "fotograf", "Rüzgar": "video", Ozan: "ses", Mert: "kurgu", "Nilgün": "denetci1", Tuna: "denetci2", Ece: "izleyici", "Aslı": "dogruluk" };
/** Ekip sözü ve itiraz alanı işin türünü değiştirmez; yalnız onları isteyen iş kendi adıyla kalır. */
const kind = (schema) => { const all = Object.keys(schema.properties), rest = all.filter((k) => k !== "say" && k !== "objections"); return rest.length ? rest : all; };
const crewAnswer = (keys, prompt, images, self) => {
  const has = (...k) => k.length === keys.length && k.every((x) => keys.includes(x)), note = (to, scene, issue, serious = false) => ({ to, scene, issue, fix: `${issue} giderilsin`, serious });
  const ask = [...(prompt.match(/Şu sahneler için karar ver: ([\d, ]+)/)?.[1] ?? "").matchAll(/\d+/g)].map(Number), again = /Sana gelen yorumlar/.test(prompt);
  if (has("say")) return { say: `${self} cevabı: stokta var` };
  if (has("objections")) return { objections: /İTİRAZ/.test(prompt) ? [1, 2].map((no) => ({ no, say: `Defne itirazı ${no}` })) : [] };
  if (has("decision", "fix")) return { decision: { denetci1: "vazgec", denetci2: "israr", izleyici: "orta" }[self], fix: self === "izleyici" ? "Orta yol bulunsun" : "" };
  if (has("replies")) return { replies: self === "kurgu" ? [{ to: "fotograf", stance: "karsi", say: "Uzun plan tempoyu düşürür" }, { to: "kurgu", stance: "ekliyor", say: "kendime" }] : self === "ses" ? [{ to: "metin", stance: "ekliyor", say: "Cümleler kısa olsun" }] : [] };
  if (has("leads")) return { leads: [{ no: 1, shows: "Kayalıkta ahtapot" }] };
  if (has("tip", "voice") || has("tip")) return { tip: `${self} önerisi`, voice: "M2" };
  if (has("replies", "changes")) {
    const said = prompt.match(/<soz>\n([\s\S]*)\n<\/soz>/)[1], n = Number(said.match(/sahne (\d+)/)?.[1] ?? 0);
    if (/KOTA/.test(said) && fs.existsSync(path.join(dir, "kota"))) return { hata: "usage limit reached" };
    if (/BOZUK/.test(said)) return { hata: "deneme hatası" };
    return { replies: [{ by: "ses", say: `Duydum: ${said}` }, ...(/Videonun durumu: hazır/.test(prompt) && /DEĞİŞSİN/.test(said) ? [{ by: "metin", say: "Metne dokunmuyorum" }] : [])], changes: /DEĞİŞSİN/.test(said) ? [{ to: "ses", scene: n, text: said }, ...(/Videonun durumu: hazır/.test(prompt) ? [] : [{ to: "izleyici", scene: 0, text: "izleyiciye" }])] : [] };
  }
  if (has("lessons")) return { lessons: [{ agent: "kurgu", text: `Ders ${(prompt.match(/^\d+\. Mert: /gm) ?? []).length + 1}`, replaces: 0, say: "Bunu aklımda tutarım" }, { agent: "kurgu", text: "ikinci ders sayılmaz", replaces: 0, say: "" }, { agent: "metin", text: "Açılış kısa olsun", replaces: 0, say: "" }] };
  if (has("view", "proposals", "risks")) return { view: "Ahtapotu anlatan kısa video", proposals: ["Deniz altı görüntüsü"], risks: [] };
  if (has("summary", "tasks", "research", "look")) return { research: ["Kaç kalbi var?", "Kolları nasıl çalışır?", "Nerede yaşar?"], look: { fotograf: [{ search: "octopus reef", named: false }], video: ["octopus swimming", "octopus swimming"] }, summary: "Üç kalpli canlı, üç sahnede.", tasks: Object.fromEntries(ROLES.map((r) => [r, `${r} görevi`])) };
  if (has("voice", "scenes")) return { ...(again && /İTİRAZ/.test(prompt) && !/itiraz edilmez\)/.test(prompt) ? { objections: [{ no: 1, say: "Ozan itirazı" }] } : {}), voice: again ? "M5" : "M2", scenes: ask.map((scene) => { const text = prompt.match(new RegExp(`^${scene}\\. (.*?)(?: \\(şimdiki okunuş.*)?$`, "m"))[1]; return { scene, text: scene === 1 ? text.replace(/\.$/, "...") : scene === 2 ? `${text} Fazladan kelime.` : text, speed: again ? 0.95 : 1.05, respell: [] }; }) };
  if (has("music", "effects", "scenes")) return { music: "epik", effects: true, scenes: ask.map((scene) => ({ scene, enter: again ? "perde" : "solma", pace: "normal", chart: null })) };
  if (has("changes")) return { changes: [{ scene: 2, shot: 1, search: "octopus closeup", show: "an octopus" }] };
  if (has("notes") && /istediği değişiklik:/.test(prompt)) return { notes: /neon yeşil/.test(prompt) ? [] : [{ to: "ses", scene: 2, issue: "Daha yavaş okunsun", fix: "Hızı düşür" }] };
  if (has("notes")) return { notes: [note("metin", 2, "İkinci cümle sönük", true), note("kurgu", 0, "Geçişler aynı")] };
  if (has("score", "notes") && !images) return { score: 6, notes: [note("video", 2, "Görüntü uzak")] };
  const tries = Number(prompt.match(/Düzeltilmiş (\d)/)?.[1] ?? 0);
  if (has("score", "notes")) return { score: /BERABER/.test(prompt) ? 9 - tries * 2 : 7, notes: [note("ses", 1, "Açılış hızlı")] };
  if (has("requirements", "notes")) {
    if (fs.existsSync(path.join(dir, "kota"))) return { hata: "usage limit reached" };
    const wanted = [...prompt.split("İstenen şartlar:")[1].matchAll(/^(\d+)\. (.*)$/gm)], bad = /KOTU/.test(prompt) ? tries >= 2 : /EKSİK/.test(prompt) ? tries < 3 : false;
    const fixText = /BERABER|KOTU/.test(prompt) ? [note("metin", 2, "Cümle değişsin", true)] : [];
    return { requirements: wanted.map((m) => ({ no: Number(m[1]), state: bad ? "eksik" : "karsilandi", note: bad ? "Karelerde görünmüyor" : "", to: bad ? "metin" : null, fix: bad ? "İkinci sahneyi değiştir" : "", scene: bad ? 2 : 0 })), notes: fixText };
  }
  return null;
};
globalThis.__claude = (prompt, schema, images, system) => {
  const self = PEOPLE[system.match(/Adın ([^;]+);/)?.[1]], full = schema.properties, r = answer(prompt, schema, images, self, system);
  return r.hata ? r : { ...("say" in full ? { say: self ? `${self} sözü` : "" } : {}), ...("objections" in full ? { objections: [] } : {}), ...r };
};
const answer = (prompt, schema, images, self, system) => {
  const keys = kind(schema);
  record({ claude: keys.join(","), kim: self, resim: images, prompt: prompt.slice(0, 6000), sistem: system.slice(0, 20000), anahtar: process.env.ANTHROPIC_API_KEY ?? null });
  const topic = prompt.match(/^Konu: .*/m)?.[0] ?? "";
  if (/BOZUK/.test(topic)) return { hata: "deneme hatası" };
  if (/KOTA/.test(topic)) return { hata: "usage limit reached" };
  if (keys.includes("parts")) {
    const wish = prompt.match(/<istek>\n([\s\S]*)\n<\/istek>/)[1];
    if (/PLANSIZ/.test(wish)) return { hata: "plan yapılamadı" };
    const own = wishOf(wish);
    const part = (topic) => ({ ...own, topic, angle: "Merak", requirements: [...(/ROTA/.test(wish) ? ["Sonda harita olsun"] : []), ...own.requirements] });
    return { name: /ROTA/.test(wish) ? "Deneme rotaları" : wish.slice(0, 40), parts: /iki ayrı/.test(wish) ? [part(`${wish} birinci yaka`), part(`${wish} ikinci yaka`)] : [part(wish)], requirements: /ROTA/.test(wish) ? ["Gerçek fotoğraf kullanılsın"] : [], tags: ["#Deneme", "deniz"] };
  }
  if (keys.includes("text_change")) {
    const wish = prompt.match(/<istek>\n([\s\S]*)\n<\/istek>/)[1], own = wishOf(wish), change = prompt.startsWith("Hazır videonun");
    return { ...own, topic: wish.slice(0, 200), angle: "Merak", text_change: own.scenes.length > 1 ? "tamami" : own.scenes.length || /metni değiştir/.test(wish) ? "bir_kismi" : "yok", requirements: change ? [] : [`Bu bölümde istenen: ${wish.slice(0, 200)}`, ...own.requirements] };
  }
  if (keys.includes("picks")) return { picks: [...prompt.matchAll(/^SAHNE (\d+)/gm)].map((m) => ({ scene: Number(m[1]), choices: [1, 2, 3].map((no) => ({ no, focus_x: 30, focus_y: 60, fit: 4 })), again: "" })) };
  const crew = crewAnswer(keys, prompt, images, self);
  if (crew) return crew;
  if (keys.includes("defects")) {
    const wanted = [...prompt.split("İstenen şartlar:")[1].matchAll(/^(\d+)\. (.*)$/gm)], tries = Number(prompt.match(/Düzeltilmiş cümle (\d)/)?.[1] ?? 0), fixed = tries > 0, mark = (ok) => (ok ? "karsilandi" : "eksik");
    // "KOTU" istenince düzeltme videoyu kötüleştirir: önce bir, sonra iki eksik.
    if (/KOTU/.test(prompt)) return { requirements: wanted.map((m, i) => ({ no: Number(m[1]), state: mark(!fixed && i > 0), note: "" })), defects: [], fix: "DÜZELT: ikinci sahneyi değiştir" };
    // "EKSİK" istenince ilk izlemede harita yok sayılır; düzeltmeden sonra kabul edilir.
    return { requirements: wanted.map((m) => { const ok = !/IMKANSIZ/.test(prompt) && (/UCTUR/.test(prompt) ? tries >= 3 : fixed || !/EKSİK/.test(prompt)); return { no: Number(m[1]), state: /ANLAŞILMAZ/.test(m[2]) ? "belirsiz" : mark(ok), note: ok ? "" : "Karelerde görünmüyor" }; }), defects: [], fix: /IMKANSIZ/.test(prompt) || (/UCTUR/.test(prompt) && tries < 3) || (/EKSİK/.test(prompt) && !fixed) ? "DÜZELT: ikinci sahneyi değiştir" : "" };
  }
  if (keys.includes("topic") && /Deneme rotaları/.test(prompt)) return { topic: "ROTA seçilen", angle: "Merak" };
  if (keys.includes("topic")) return { topic: `Seçilen konu ${Date.now()}`, angle: "Merak" };
  if (keys.includes("problems")) return { problems: [] };
  if (keys.includes("facts")) return { facts: [1, 2, 3].map((i) => ({ claim: `Bilgi ${i}`, url: "https://kaynak.example/a" })) };
  const s = (narration, visual, o = {}) => ({ narration, visual, headline: "", number_value: null, number_prefix: "", number_suffix: "", items: [], search_query: "", image_prompt: "", shots: [{ search: `${visual || "sea"} ${narration.split(" ").slice(0, 2).join(" ")}`, show: "waves at night" }], ...o });
  const changed = /<istek>/.test(prompt), repair = /DÜZELT:/.test(prompt) ? Number(prompt.match(/Düzeltilmiş cümle (\d)/)?.[1] ?? 0) + 1 : 0;
  if (/ROTA/.test(topic)) return {
    title: `Rota ${/ikinci/.test(topic) ? "iki" : "bir"}`, hook: "Yürüyerek gezin", tags: ["yedek"],
    scenes: [
      s(`Bu saray suyun hemen kıyısında duruyor${/IMKANSIZ/.test(topic) ? ", IMKANSIZ" : /KOTU/.test(topic) ? ", KOTU" : /UCTUR/.test(topic) ? ", UCTUR" : ""}.`, "foto", { search_query: /FOTO2/.test(prompt) ? "Test Palace dış" : "Test Palace", headline: "Saray" }),
      s(repair ? `Düzeltilmiş cümle ${repair} burada okunuyor ve bitiyor.` : `Buradan çarşıya on dakikada yürünüyor${/EKSİK/.test(topic) ? ", EKSİK" : ""}.`, "zaman", { headline: "Tarihi", items: [{ display: "1861", label: "Yapıldı", value: null }, { display: "1984", label: "Müze oldu", value: null }] }),
      s("Haritada gördüğünüz bu iki durak birbirine çok yakın duruyor.", "harita", { headline: "Rota", route: "yuruyus", places: [{ name: "Birinci Durak", lat: 41.03, lon: 29.01 }, { name: "İkinci Durak", lat: 41.036, lon: 29.02 }] }),
    ],
    description: "Rota açıklaması.", hashtags: ["rota"], x_text: "X", sources: [{ claim: "Yer", url: "https://kaynak.example/a" }],
  };
  const draw = (o) => (/gorsel kullanılamıyor/.test(prompt) ? { visual: "vurgu", headline: "Çizimsiz" } : { visual: "gorsel", ...o });
  if (/KATMAN/.test(topic)) return {
    title: "Katmanlı video", hook: "Açılış yazısı",
    scenes: [
      s("Bu altın para tam yüz yıl denizin dibinde kaldı.", "", draw({ image_prompt: "dark sea floor", layer_prompt: "a gold coin", camera: "yaklas", layer_motion: "don", air: "toz" })),
      s("Onu bulan dalgıç önce taş sandı.", "", draw({ image_prompt: "sandy reef", layer_prompt: "OPAK stone", camera: "sag", layer_motion: "sagdan", air: "sis" })),
      s("Bugün paranın değeri kimse tarafından bilinmiyor.", "", draw({ image_prompt: "SUZGEC hall", headline: "Değeri belirsiz" })),
      s("Belki de en güzel yanı tam olarak bu.", "", draw({ image_prompt: "sunrise over sea", camera: "yukari", air: "yagmur" })),
    ],
    description: "Açıklama.", hashtags: ["para"], x_text: "X", sources: [{ claim: "Para", url: "https://kaynak.example/a" }],
  };
  const team = /Ekip toplantısında kararlaştırılan/.test(prompt), turn = changed ? Number(prompt.match(/Düzeltilmiş (\d)/)?.[1] ?? 0) + 1 : 0, mood = topic.match(/KOTU|EKSİK|BERABER/)?.[0];
  if (team) return {
    title: turn ? "Ekip başlığı" : "İlk başlık", hook: "Açılış yazısı",
    scenes: [
      s("Ahtapotların tam üç kalbi var.", "stok", { search_query: "octopus reef" }),
      s(turn ? `Düzeltilmiş ${turn} cümle burada okunuyor${mood ? `, ${mood}` : ""}.` : "Yüzerken bu kalplerden biri duruyor.", "stok", { search_query: "octopus swimming", headline: "Biri duruyor" }),
      s("Kollarında ise 2 yüz milyondan fazla sinir hücresi bulunuyor ve hepsi birbiriyle konuşuyor.", "buyuk_sayi", { number_value: 200, number_suffix: " milyon", headline: "Kollardaki sinir hücresi" }),
    ],
    description: "Açıklama metni.", hashtags: ["ahtapot"], x_text: "X", sources: [{ claim: "Üç kalp", url: "https://kaynak.example/a" }],
  };
  return {
    title: changed ? "Değişen başlık" : "Deneme başlığı", hook: "Açılış yazısı",
    scenes: [
      s("Ahtapotların tam üç kalbi var ve kanları mavi.", "", draw({ image_prompt: "octopus", layer_prompt: "a tiny diver" })),
      s(changed ? "Yüzerken bu kalplerden biri tamamen duruyor, bu yeni cümle." : "Yüzerken bu kalplerden biri duruyor.", "stok", { search_query: "octopus swimming", headline: "Biri duruyor" }),
      s("Kollarında ise 2 yüz milyondan fazla sinir hücresi bulunuyor.", "buyuk_sayi", { number_value: 200, number_suffix: " milyon", headline: "Kollardaki sinir hücresi" }),
    ],
    description: "Açıklama metni.", hashtags: ["#ahtapot", "deniz canlısı"], x_text: "X metni", sources: [{ claim: "Üç kalp", url: "https://kaynak.example/a" }],
  };
};
/** Dosyanın her satırı bekletilecek bir iş türüdür; "~alan" o alanı isteyen her işi bekletir. */
globalThis.__bekle = async (schema, o) => {
  const keys = kind(schema).join(",");
  const f = path.join(dir, "claude-bekle"), held = () => { try { return fs.readFileSync(f, "utf8").trim().split("\n").some((l) => l === keys || (l[0] === "~" && keys.split(",").includes(l.slice(1)))); } catch { return false; } };
  while (held()) { if (o.abortController.signal.aborted) throw new Error("aborted"); await new Promise((r) => setTimeout(r, 50)); }
};
registerHooks({
  resolve: (spec, ctx, next) => (spec === "@anthropic-ai/claude-agent-sdk" ? { url: "taklit:claude", shortCircuit: true } : next(spec, ctx)),
  load: (url, ctx, next) => (url === "taklit:claude" ? {
    format: "module", shortCircuit: true,
    source: `export const tool = (name, about, shape, run) => ({ name, run }), createSdkMcpServer = (o) => o;
    export async function* query({ prompt, options }) {
      if (options.env.ANTHROPIC_API_KEY) throw new Error("API anahtarı sızdı");
      if (options.tools.some((t) => !["WebSearch", "WebFetch"].includes(t))) throw new Error("Fazla araç açık");
      let text = prompt, images = 0;
      if (typeof prompt !== "string") { text = ""; for await (const m of prompt) for (const c of m.message.content) c.type === "text" ? (text += c.text + "\\n") : images++; }
      if (options.tools.length) yield { type: "assistant", message: { content: [{ type: "tool_use", name: "WebSearch", input: { query: "ahtapot kalbi" } }] } };
      // "claude-bekle" dosyasındaki alanları isteyen iş, dosya silinene veya iş kesilene kadar bekler.
      await globalThis.__bekle(options.outputFormat.schema, options);
      // Konusunda SORU geçen videoda danışabilen her agent üç kez sorar; üçüncüsü geri çevrilir.
      const ask = options.mcpServers?.ekip.tools[0];
      if (Boolean(ask) !== options.allowedTools.includes("mcp__ekip__sor")) throw new Error("Soru aracının izni yanlış");
      if (ask && /^Konu: .*SORU/m.test(text)) for (const soru of ["Hangi çekim var?", "Peki gece çekimi?", "Bir de şu?"]) {
        yield { type: "assistant", message: { content: [{ type: "tool_use", name: "mcp__ekip__sor", input: { kime: "izleyici", soru } }] } };
        text += "\\nCEVAP: " + (await ask.run({ kime: "izleyici", soru })).content[0].text;
      }
      const r = globalThis.__claude(text + "\\n" + (options.systemPrompt.match(/Kanal sahibi[^]*$/)?.[0] ?? ""), options.outputFormat.schema, images, options.systemPrompt);
      yield r.hata ? { type: "result", subtype: "error_during_execution", is_error: true, errors: [r.hata] } : { type: "result", subtype: "success", is_error: false, structured_output: r };
    }` } : next(url, ctx)),
});

const jpg = path.join(dir, "g.jpg"), mp4 = path.join(dir, "s.mp4");
if (!fs.existsSync(mp4)) {
  execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1024x1536", "-frames:v", "1", jpg]);
  execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1080x1920:r=30", "-t", "10", "-pix_fmt", "yuv420p", mp4]);
}
const real = globalThis.fetch;
const no = (q) => [...q].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) * 10;
const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers });
let views = 100;
// Tek bir su alanı ve yolu olan küçük harita parçası (Mapbox Vector Tile).
const { PbfWriter } = await import("pbf");
const layer = (name, type, geometry, value) => (_, w) => {
  w.writeVarintField(15, 2); w.writeStringField(1, name); w.writeStringField(3, "class"); w.writeMessage(4, (_, v) => v.writeStringField(1, value)); w.writeVarintField(5, 4096);
  w.writeMessage(2, (_, f) => { f.writePackedVarint(2, [0, 0]); f.writeVarintField(3, type); f.writePackedVarint(4, geometry); });
};
const zz = (n) => (n << 1) ^ (n >> 31), tile = new PbfWriter();
tile.writeMessage(3, layer("water", 3, [9, zz(0), zz(0), 26, zz(2000), zz(0), zz(0), zz(4096), zz(-2000), zz(0), 15], "ocean"));
tile.writeMessage(3, layer("transportation", 2, [9, zz(0), zz(2048), 10, zz(4096), zz(300)], "primary"));
const tileBytes = tile.finish();
globalThis.fetch = async (url, init = {}) => {
  const u = String(url), h = new URL(u).hostname;
  if (h === "127.0.0.1" || h === "localhost") return real(url, init);
  record({ url: u, method: init.method ?? "GET", auth: new Headers(init.headers).get("authorization")?.slice(0, 40), body: typeof init.body === "string" ? init.body.slice(0, 2000) : undefined });
  if (h === "api.openai.com") return json({ data: [{ b64_json: fs.readFileSync(jpg).toString("base64") }] });
  const ask = new URL(u).searchParams;
  if (h === "api.pexels.com") {
    const n = no(ask.get("query"));
    if (fs.existsSync(path.join(dir, "pexels-bos"))) return json({ videos: [], photos: [] });
    return u.includes("/videos/") ? json({ videos: [1, 2].map((i) => ({ id: n + i, duration: 10, url: `https://www.pexels.com/video/waves-${n + i}/`, image: "https://foto.example/o.jpg", user: { name: "Ada" }, video_files: [{ link: "https://dosya.example/s.mp4", width: 1080, height: 1920, file_type: "video/mp4" }] })) })
      : json({ photos: [{ id: n + 3, width: 2000, height: 3000, url: "https://www.pexels.com/photo/a-1/", alt: "dalga", photographer: "Ece", src: { large2x: "https://foto.example/p.jpg", medium: "https://foto.example/p.jpg" } }] });
  }
  if (h === "pixabay.com") {
    const n = no(ask.get("q")), one = (id) => ({ id, tags: "deniz, dalga", pageURL: `https://pixabay.com/x-${id}/`, user: "Umut" });
    if (fs.existsSync(path.join(dir, "pixabay-bos"))) return json({ hits: [] });
    return u.includes("/videos/") ? json({ hits: [1, 2].map((i) => ({ ...one(n + i), duration: 10, videos: { medium: { url: "https://dosya.example/s.mp4", width: 1920, height: 1080, thumbnail: "https://foto.example/o.jpg" }, small: { url: "x", width: 960, height: 540 } } })) })
      : json({ hits: [{ ...one(n + 3), imageWidth: 2000, imageHeight: 3000, largeImageURL: "https://foto.example/p.jpg", webformatURL: "https://foto.example/p.jpg" }] });
  }
  if (h === "commons.wikimedia.org" && /filetype:video/.test(ask.get("gsrsearch"))) return json({});
  if (h === "commons.wikimedia.org") return fs.existsSync(path.join(dir, "foto-yok")) ? json({ error: { code: "yogun" } }) : json({ query: { pages: Object.fromEntries([["1", "cc-by-sa-4.0", ""], ["2", "cc-by-4.0", ""], ["3", "cc0", "personality"], ["4", "cc0", ""]].map(([k, lic, rest]) => [String((/Test Palace/.test(ask.get("gsrsearch")) ? 0 : no(ask.get("gsrsearch"))) + Number(k)), lic, rest]).map(([id, lic, rest]) => [id, { pageid: Number(id), index: Number(id), title: `File:Foto ${id}.jpg`, imageinfo: [{ width: 1024, height: 1536, mime: "image/jpeg", thumburl: `https://foto.example/${id}.jpg?utm=1`, extmetadata: { License: { value: lic }, Artist: { value: '<a href="x">Ayşe &amp; Can</a>' }, Restrictions: { value: rest } } }] }])) } });
  if (h === "api.openverse.org") return json({ results: [] });
  if (h === "foto.example") return new Response(fs.readFileSync(jpg));
  if (h.endsWith("wikipedia.org") || h === "www.wikidata.org") { const q = new URL(u).searchParams.get("gsrsearch"); return json({ query: { pages: { 1: { index: 1, title: q, coordinates: [/Birinci/.test(q) ? { lat: 41.0301, lon: 29.0101 } : { lat: 41.0361, lon: 29.0201 }] } } } }); }
  if (u === "https://tiles.openfreemap.org/planet") return json({ tiles: ["https://tiles.openfreemap.org/p/{z}/{x}/{y}.pbf"] });
  if (h === "tiles.openfreemap.org") return new Response(tileBytes);
  if (h === "routing.openstreetmap.de") { const [a, b] = u.match(/\/foot\/([^?]+)\?/)[1].split(";").map((x) => x.split(",").map(Number)); return json({ routes: [{ distance: 1200, geometry: { coordinates: [a, [(a[0] + b[0]) / 2, a[1]], b] } }] }); }
  if (h === "dosya.example") return new Response(fs.readFileSync(mp4));
  if (h === "oauth2.googleapis.com" && String(init.body).includes("authorization_code")) return String(init.body).includes("code=gecerli") ? json({ refresh_token: "yeni-izin" }) : json({ error_description: "Kod geçersiz" }, 400);
  if (h === "oauth2.googleapis.com") return json({ access_token: "at", expires_in: 3600 });
  if (u.includes("uploadType=resumable")) return json({}, 200, { location: "https://yukle.example/1" });
  if (h === "yukle.example") return json({ id: "yt1" });
  if (u.includes("/youtube/v3/videos?")) return json({ items: [{ statistics: { viewCount: String((views += 50)), likeCount: "7", commentCount: "1" } }] });
  if (u.includes("commentThreads")) return json({ items: [{ snippet: { topLevelComment: { id: "c1", snippet: { authorDisplayName: "Ali", textDisplay: "<b>Harika</b> video", likeCount: 1, publishedAt: new Date().toISOString() } } } }] });
  if (h === "graph.facebook.com") return fs.existsSync(path.join(dir, "ig-hata")) ? json({ error: { message: "Invalid token" } }, 400)
    : u.endsWith("/media") ? json({ id: "box" }) : u.includes("status_code") ? json({ status_code: "FINISHED" }) : u.endsWith("/media_publish") ? json({ id: "ig1" }) : u.includes("permalink") ? json({ permalink: "https://www.instagram.com/reel/a/" }) : u.includes("insights") ? json({ data: [{ name: "views", values: [{ value: 30 }] }] }) : json({ like_count: 3, comments_count: 0 });
  if (h === "rupload.facebook.com") return json({ success: true });
  if (h === "api.x.com") return u.endsWith("/tweets") ? json({ error: "sunucu" }, 503) : json({ data: { id: "m1" } });
  throw new Error(`Taklit edilmeyen adres: ${u}`);
};
