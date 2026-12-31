import { NextResponse, type NextRequest } from "next/server";

/** Panel yalnızca bu bilgisayardan açılır. Başka bir alan adı 127.0.0.1'e yönlendirilerek
 *  panele ulaşılmasın diye adres de kontrol edilir. */
export function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").replace(/:\d+$/, "");
  if (host !== "127.0.0.1" && host !== "localhost") return new NextResponse("Yalnızca bu bilgisayardan açılabilir.", { status: 403 });
  return NextResponse.next();
}
