import { codexLogin } from "@/src/providers/codex";

export const dynamic = "force-dynamic";

/** Codex girişini başlatıp OpenAI'nin sayfasına yönlendirir; onaydan sonra Codex girişi bu bilgisayara kaydeder. */
export async function GET() {
  try { return Response.redirect(await codexLogin()); } catch (e) {
    return new Response(null, { status: 302, headers: { location: `/baglantilar?${new URLSearchParams({ hata: `Codex girişi başlatılamadı: ${(e as Error).message}` })}` } });
  }
}
