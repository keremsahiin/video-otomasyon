import { helperReport } from "@/src/core/mac";

export const dynamic = "force-dynamic";

/** Mac yardımcısı 5 saniyede bir sorar. Özel başlık, tarayıcıda açık başka bir sitenin bildirimleri çekmesini engeller. */
export function POST(req: Request) {
  if (req.headers.get("x-mac-yardimcisi") !== "1") return new Response(null, { status: 403 });
  return new Response(helperReport(), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
