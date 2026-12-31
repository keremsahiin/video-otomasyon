import { revalidatePath } from "next/cache";
import { UserError } from "@/src/core/errors";

/** Her işlem sonucunu söyler: `ok` ekranda kısa süre görünür, `error` formun altında kalır, `go` varsa o sayfaya geçilir. */
export type Result = { ok: string; go?: string } | { error: string };

/** Tarayıcı formdaki satır sonlarını CRLF yapar; metin yazıldığı gibi saklanır. */
export const str = (f: FormData, k: string) => String(f.get(k) ?? "").replace(/\r\n?/g, "\n").trim();
export const formId = (f: FormData) => Number(f.get("id"));
export const fail = (m: string): never => { throw new UserError(m); };
export async function act(job: () => string | { ok: string; go?: string } | Promise<string>): Promise<Result> {
  try {
    const r = await job();
    revalidatePath("/", "layout");
    return typeof r === "string" ? { ok: r } : r;
  } catch (e) {
    if (!(e instanceof UserError)) console.error(e);
    return { error: (e as Error).message };
  }
}
export function whole(f: FormData, k: string, name: string, lo: number, hi: number) {
  const n = Number(str(f, k));
  if (!str(f, k) || !Number.isInteger(n) || n < lo || n > hi) fail(`${name} ${lo} ile ${hi} arasında tam sayı olmalı.`);
  return n;
}
