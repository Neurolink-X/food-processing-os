import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { identityClient } from "../../../../../server/modules/identity/client";
import { authConfig } from "../../../../../server/modules/identity/config";
import { safeQuoteReturn } from "../../../../../lib/quote-return";
import {postAuthDestination} from "../../../../../server/modules/identity/journey";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const config = authConfig();
  const jar = await cookies();
  const raw = jar.get("foodzeno-google-intent")?.value;
  jar.delete("foodzeno-google-intent");
  let locale:"en"|"hi" = "en", next = "";
  if (raw) { try { const intent=JSON.parse(raw); locale=intent.locale==="hi"?"hi":"en"; next=safeQuoteReturn(locale,intent.next); } catch {} }
  const back = "/"+locale+"/auth/login?"+new URLSearchParams(next?{status:"google-error",next}:{status:"google-error"});
  const go=(path:string)=>NextResponse.redirect(new URL(path,config?.site??request.nextUrl.origin),{status:303,headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
  const code=request.nextUrl.searchParams.get("code");
  if(!config||!raw||!code||code.length>2048||request.nextUrl.searchParams.has("error")) return go(back);
  const client=await identityClient(true);
  if(!client)return go(back);
  const {error}=await client.auth.exchangeCodeForSession(code);
  if(error)return go(back);
  const {data:{user},error:identityError}=await client.auth.getUser();
  if(identityError||!user?.email_confirmed_at||user.is_anonymous){await client.auth.signOut({scope:"local"});return go(back);}
  return go(await postAuthDestination(client,locale,user.id,next));
}
