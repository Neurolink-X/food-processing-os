import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "../../../../locales/messages";
import { identityClient } from "../../../../server/modules/identity/client";
import { authConfig } from "../../../../server/modules/identity/config";
import {cookies} from "next/headers";
import {postAuthDestination} from "../../../../server/modules/identity/journey";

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
    if (!error) {
      if(recovery)path=`/${locale}/auth/reset`;
      else {
        const jar=await cookies(),next=jar.get("foodzeno-email-next")?.value;
        jar.delete("foodzeno-email-next");
        const {data:{user},error:identityError}=await client.auth.getUser();
        if(!identityError&&user?.email_confirmed_at&&!user.is_anonymous)path=await postAuthDestination(client,locale,user.id,next);
      }
    }
  }

  return NextResponse.redirect(new URL(path, config?.site ?? request.url), {
    status: 303,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
