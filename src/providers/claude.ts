import { AsyncLocalStorage } from "node:async_hooks";
import { createSdkMcpServer, query, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import path from "node:path";
import fs from "node:fs";
import { secret } from "../core/secrets";
import { setting } from "../core/db";
import { DATA } from "../core/paths";
import { TemporaryError, temporaryReason } from "../core/errors";
import { Gate } from "../core/gate";
import { type Job, type Work, checkpoint, work } from "../core/trace";

/** Metin veya bakılacak bir jpg dosyası. */
export type Part = { text: string } | { image: string };

async function* message(parts: Part[]) {
  yield {
    type: "user" as const, parent_tool_use_id: null, session_id: "",
    message: { role: "user" as const, content: parts.map((p) => ("text" in p ? { type: "text" as const, text: p.text }
      : { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: fs.readFileSync(p.image).toString("base64") } })) },
  };
}

/** Agent işinin ortasında bir arkadaşına danışır ve cevabını bekler. */
export interface Consult { /** Sorulabilecek kişiler ve neyi bildikleri */ who: Record<string, string>; answer(to: string, question: string): Promise<string> }
export const MAX_QUESTIONS = 2;
/** Aynı anda en çok bu kadar Claude oturumu açılır; her biri ayrı süreçtir ve bellek tutar. */
export const AT_ONCE = 8;
/** Birinin beklediği kısa cevapların yeri ayrıdır. Soran agent yerini bırakmadan bekler; aynı sıraya girseler bütün yerler soranlarla dolunca kimse ilerleyemezdi. Kullanıcının yeni isteği ve sohbete yazdığı da ekibin işini beklemez. */
const WORK = new Gate(AT_ONCE), ANSWERS = new Gate(4);
interface Ask<T> extends Omit<Job<T>, "claude" | "wait"> { schema: z.ZodType<T>; system: string; prompt: string | Part[]; web?: boolean; effort?: "low" | "medium" | "high"; consult?: Consult; /** Bekleyen bir arkadaşa veya kullanıcıya cevap */ reply?: boolean }
export async function askClaude<T>(o: Ask<T>): Promise<T> {
  return work({ ...o, claude: true }, (w) => (o.reply ? ANSWERS : WORK).run(() => { checkpoint(); w.start(); return session(o, w); }, w.signal));
}
const ASK = "mcp__ekip__sor";
function askTool({ who, answer }: Consult) {
  let left = MAX_QUESTIONS;
  // Araç, oturumun ileti döngüsünden çağrılır; cevabın da aynı videonun geçmişine yazılması için bağlam saklanır.
  const here = AsyncLocalStorage.snapshot();
  return createSdkMcpServer({ name: "ekip", version: "1.0.0", tools: [tool("sor", `Ekipten bir arkadaşına kısa bir soru sorar, cevabını döndürür. En çok ${MAX_QUESTIONS} soru. Kişiler: ${Object.entries(who).map(([k, x]) => `${k} (${x})`).join(", ")}`,
    { kime: z.enum(Object.keys(who) as [string]), soru: z.string().describe("Arkadaşınla konuşur gibi, tek kısa soru") }, async ({ kime, soru }) => ({
      content: [{ type: "text" as const, text: left-- > 0 ? await here(() => answer(kime, soru)) : "Bu işte soru hakkın bitti. Elindekilerle karar ver." }],
    }))] });
}
/** Agent'ın o an ne yaptığı, oturumdan gelen iletilerden okunur. */
function doing(b: { type: string; name?: string; input?: any }): string | null {
  if (b.type === "thinking") return "Düşünüyor";
  if (b.type !== "tool_use") return null;
  if (b.name === ASK) return `Arkadaşına soruyor: ${b.input?.soru ?? ""}`;
  if (b.name === "WebSearch") return `Web'de arıyor: ${b.input?.query ?? ""}`;
  if (b.name !== "WebFetch") return "Yanıtını yazıyor";
  try { return `Okuyor: ${new URL(b.input.url).hostname.replace(/^www\./, "")}`; } catch { return "Sayfa okuyor"; }
}
async function session<T>(o: Ask<T>, w: Work): Promise<T> {
  const token = secret("CLAUDE_CODE_OAUTH_TOKEN");
  const env: Record<string, string | undefined> = { ...process.env };
  // Ortamda API anahtarı varsa abonelik yerine ondan ücret kesilir; bilerek çıkarıyoruz.
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;
  if (token) env.CLAUDE_CODE_OAUTH_TOKEN = token;
  const cwd = path.join(DATA, "claude");
  fs.mkdirSync(cwd, { recursive: true });
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 12 * 60_000), cut = () => ac.abort();
  if (w.signal?.aborted) cut(); else w.signal?.addEventListener("abort", cut, { once: true });
  const system = o.system + (w.again ? `\n\nKanal sahibi bu işi yarıda kesip yeniden yaptırıyor. Sözü önceliklidir: ${w.again}` : "");
  const steps: string[] = [], kept = { system, prompt: typeof o.prompt === "string" ? o.prompt : o.prompt.map((p) => ("text" in p ? p.text : "[kare]")).join("\n"), steps };
  w.keep(kept);
  // Yalnızca web araçları açık: internetten okunan bir metin dosyalara veya komutlara erişemez.
  const tools = o.web ? ["WebSearch", "WebFetch"] : [];
  try {
    for await (const m of query({
      prompt: typeof o.prompt === "string" ? o.prompt : message(o.prompt),
      options: {
        abortController: ac, cwd, env, tools, allowedTools: o.consult ? [...tools, ASK] : tools, ...(o.consult ? { mcpServers: { ekip: askTool(o.consult) } } : {}),
        model: setting("claude_model") || "claude-opus-5-6",
        effort: o.effort ?? "medium",
        systemPrompt: system, settingSources: [], strictMcpConfig: true, persistSession: false,
        permissionMode: "dontAsk", maxTurns: (o.web ? 40 : 6) + (o.consult ? MAX_QUESTIONS * 2 : 0),
        outputFormat: { type: "json_schema", schema: z.toJSONSchema(o.schema, { target: "draft-7" }) as Record<string, unknown> },
      },
    })) {
      if (m.type === "assistant") for (const b of m.message.content) { const text = doing(b); if (text) { w.act(text); if (b.type === "tool_use" && /^Web|^Ok|^Ark/.test(text)) steps.push(text); } }
      if (m.type !== "result") continue;
      if (m.subtype === "success" && !m.is_error && m.structured_output) {
        const answer = o.schema.parse(m.structured_output);
        w.keep({ ...kept, output: JSON.stringify(answer, null, 2) });
        return answer;
      }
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
    w.signal?.removeEventListener("abort", cut);
  }
}
