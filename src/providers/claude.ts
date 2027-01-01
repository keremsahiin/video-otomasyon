import { query } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import path from "node:path";
import fs from "node:fs";
import { secret } from "../core/secrets";
import { setting } from "../core/db";
import { DATA } from "../core/paths";
import { TemporaryError, temporaryReason } from "../core/errors";

/** Metin veya bakılacak bir jpg dosyası. */
export type Part = { text: string } | { image: string };

async function* message(parts: Part[]) {
  yield {
    type: "user" as const, parent_tool_use_id: null, session_id: "",
    message: { role: "user" as const, content: parts.map((p) => ("text" in p ? { type: "text" as const, text: p.text }
      : { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: fs.readFileSync(p.image).toString("base64") } })) },
  };
}

/** Aynı anda en çok bu kadar Claude oturumu açılır; her biri ayrı süreçtir ve bellek tutar. */
export const AT_ONCE = 4;
let busy = 0;
const line: (() => void)[] = [];
interface Ask<T> { schema: z.ZodType<T>; system: string; prompt: string | Part[]; web?: boolean; effort?: "low" | "medium" | "high" }
export async function askClaude<T>(o: Ask<T>): Promise<T> {
  if (busy >= AT_ONCE) await new Promise<void>((r) => line.push(r)); else busy++;
  // Sıradaki varsa yer ona geçer, sayı değişmez.
  try { return await session(o); } finally { const next = line.shift(); if (next) next(); else busy--; }
}
async function session<T>(o: Ask<T>): Promise<T> {
  const token = secret("CLAUDE_CODE_OAUTH_TOKEN");
  const env: Record<string, string | undefined> = { ...process.env };
  // Ortamda API anahtarı varsa abonelik yerine ondan ücret kesilir; bilerek çıkarıyoruz.
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;
  if (token) env.CLAUDE_CODE_OAUTH_TOKEN = token;
  const cwd = path.join(DATA, "claude");
  fs.mkdirSync(cwd, { recursive: true });
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 12 * 60_000);
  // Yalnızca web araçları açık: internetten okunan bir metin dosyalara veya komutlara erişemez.
  const tools = o.web ? ["WebSearch", "WebFetch"] : [];
  try {
    for await (const m of query({
      prompt: typeof o.prompt === "string" ? o.prompt : message(o.prompt),
      options: {
        abortController: ac, cwd, env, tools, allowedTools: tools,
        model: setting("claude_model") || "claude-opus-5-6",
        effort: o.effort ?? "medium",
        systemPrompt: o.system, settingSources: [], strictMcpConfig: true, persistSession: false,
        permissionMode: "dontAsk", maxTurns: o.web ? 40 : 6,
        outputFormat: { type: "json_schema", schema: z.toJSONSchema(o.schema, { target: "draft-7" }) as Record<string, unknown> },
      },
    })) {
      if (m.type !== "result") continue;
      if (m.subtype === "success" && !m.is_error && m.structured_output) return o.schema.parse(m.structured_output);
      const detail = m.subtype === "success" ? m.result : `${m.subtype} ${m.errors?.join(" ") ?? ""}`;
      throw new Error(`Claude yanıtı alınamadı: ${detail.slice(0, 300)}`);
    }
    throw new Error("Claude yanıt vermeden kapandı");
  } catch (e) {
    if (ac.signal.aborted) throw new TemporaryError("Claude 12 dakikada yanıt vermedi");
    if (/prompt is too long|context (window|length)|request too large/i.test((e as Error).message)) throw new Error("Metin, Claude'un bir seferde okuyabileceğinden uzun. Kısaltın veya ayrı isteklere bölün");
    const msg = (e as Error).message, why = temporaryReason(msg);
    if (why) throw new TemporaryError(`${why} (${msg.slice(0, 200)})`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
