import { z } from "zod";
import { secret, serviceKey } from "../core/secrets";
import { TemporaryError, UserError } from "../core/errors";
import type { Service } from "../core/types";

/** Anahtar açık bağlantıdan gitmesin: http yalnızca bu bilgisayardaki servisler için kabul edilir. */
export function checkBaseUrl(raw: string): string {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new UserError("Adres geçerli değil. Örnek: https://api.ornek.com/v1"); }
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && local)) throw new UserError("Adres https ile başlamalı (bu bilgisayardaki servisler için http olabilir)");
  if (u.username || u.password || u.search || u.hash) throw new UserError("Adres yalnızca servisin kök adresi olmalı, anahtar içermemeli");
  return u.href.replace(/\/+$/, "");
}

/** Docker'ın içinden "localhost" konteynerin kendisidir; Mac'te çalışan servise Docker'ın verdiği adla gidilir. */
export const reach = (url: string) => (process.env.OTOMASYON_MAC ? url.replace(/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(?=[:/]|$)/, `http://${process.env.OTOMASYON_MAC}`) : url);

class ServiceError extends Error { constructor(m: string, readonly status: number) { super(m); } }

async function request(s: Service, path: string, body?: unknown, timeout = 240_000): Promise<any> {
  const key = secret(serviceKey(s.id));
  const res = await fetch(reach(`${s.base_url}/${path}`), {
    method: body ? "POST" : "GET",
    headers: { ...(key ? { Authorization: `Bearer ${key}` } : {}), ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeout),
  }).catch(() => { throw new TemporaryError(`${s.name} servisine ulaşılamadı`); });
  const text = await res.text();
  if (res.status === 429 || res.status >= 500) throw new TemporaryError(`${s.name} şu an yanıt veremiyor (${res.status}): ${text.slice(0, 200)}`);
  if (!res.ok) throw new ServiceError(`${s.name} ${res.status}: ${text.slice(0, 300)}`, res.status);
  try { return JSON.parse(text); } catch { throw new Error(`${s.name} beklenen biçimde yanıt vermedi`); }
}

/** OpenAI uyumlu sohbet servisi. Şemalı çıktıyı desteklemeyen servislerde şema metin olarak verilir. */
export async function askService<T>(s: Service, o: { schema: z.ZodType<T>; system: string; prompt: string }): Promise<T> {
  const schema = z.toJSONSchema(o.schema, { target: "draft-7" });
  let plain = false, note = "";
  for (let i = 0; ; i++) {
    const messages = [
      { role: "system", content: plain ? `${o.system}\n\nYalnızca şu JSON şemasına uyan tek bir JSON nesnesi döndür:\n${JSON.stringify(schema)}` : o.system },
      { role: "user", content: o.prompt + note },
    ];
    const response_format = plain ? { type: "json_object" } : { type: "json_schema", json_schema: { name: "yanit", schema } };
    let r: any;
    try {
      r = await request(s, "chat/completions", { model: s.model, messages, response_format });
    } catch (e) {
      if (!plain && e instanceof ServiceError && (e.status === 400 || e.status === 422)) { plain = true; continue; }
      throw e;
    }
    const content = String(r.choices?.[0]?.message?.content ?? "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
    let problem: string;
    try {
      const parsed = o.schema.safeParse(JSON.parse(content));
      if (parsed.success) return parsed.data;
      problem = z.prettifyError(parsed.error);
    } catch { problem = "Yanıt geçerli JSON değil"; }
    if (i >= 2) throw new Error(`${s.name} istenen biçimde yanıt vermedi: ${problem.slice(0, 200)}`);
    note = `\n\nÖnceki yanıtın şu nedenle kabul edilmedi, düzelt:\n${problem.slice(0, 1500)}`;
  }
}

export async function serviceImage(s: Service, prompt: string): Promise<Buffer> {
  const d = (await request(s, "images/generations", { model: s.model, prompt, n: 1, size: "1024x1536" })).data?.[0];
  if (d?.b64_json) return Buffer.from(d.b64_json, "base64");
  if (!d?.url) throw new Error(`${s.name} görsel döndürmedi`);
  const u = new URL(d.url);
  if (u.protocol !== "https:" && u.origin !== new URL(s.base_url).origin) throw new Error(`${s.name} güvenli olmayan bir görsel adresi döndürdü`);
  const res = await fetch(reach(u.href), { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${s.name} görseli indirilemedi: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Paneldeki "Dene" düğmesi. Görsel servisinde ücret çıkmasın diye yalnız bağlantı yoklanır. */
export async function testService(s: Service): Promise<string> {
  if (s.kind === "metin") {
    await askService(s, { schema: z.object({ tamam: z.boolean() }), system: "Bağlantı denemesi.", prompt: "tamam alanını true yap." });
    return `${s.name} çalışıyor.`;
  }
  await request(s, "models", undefined, 20_000);
  return `${s.name} yanıt veriyor. Görsel üretimi ilk videoda denenir.`;
}
