import fs from "node:fs";
import { run } from "@/src/core/crew";
import { detailFile } from "@/src/core/trace";

export const dynamic = "force-dynamic";

/** Agent işinin tam metni. Dosyalar 30 günlük temizlikte silinir; özet veritabanında kalır. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, r = /^\d+$/.test(id) ? run(Number(id)) : undefined;
  try { return new Response(fs.readFileSync(detailFile(r!.video_id, r!.id)), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } }); } catch { return new Response(null, { status: 404 }); }
}
