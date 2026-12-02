import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "../../../../locales/messages";
import { identityClient } from "../../../../server/modules/identity/client";
import { authConfig } from "../../../../server/modules/identity/config";

export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const { locale: candidate } = await params;
  const locale = isLocale(candidate) ? candidate : "en";
  const config = authConfig();
  const client = await identityClient(true);
  const code = request.nextUrl.searchParams.get("code");
  const recovery = request.nextUrl.searchParams.get("flow") === "recovery";
  let path = `/${locale}/auth/login?status=callback-error`;

  if (client && code) {
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) path = recovery ? `/${locale}/auth/reset` : `/${locale}/account`;
  }

  return NextResponse.redirect(new URL(path, config?.site ?? request.url), {
    status: 303,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
