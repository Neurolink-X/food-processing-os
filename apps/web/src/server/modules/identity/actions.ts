"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "./client";
import {safeQuoteReturn} from "../../../lib/quote-return";
import { authConfig } from "./config";
import {postAuthDestination} from "./journey";

type Flow = "login" | "signup" | "forgot" | "reset";

function localePath(locale: string) {
  return isLocale(locale) ? `/${locale}` : "/en";
}

function confirmationUrl(base: string, callback: string, recovery: boolean) {
  const url = new URL(callback, base);
  if (recovery) url.searchParams.set("flow", "recovery");
  return url.href;
}

export async function submitIdentity(locale: string, flow: Flow, body: FormData) {
  const root = localePath(locale);
  if (flow !== "login" && flow !== "signup" && flow !== "forgot" && flow !== "reset") redirect(root);
  const back = `${root}/auth/${flow}`;
  const returnTo=flow==="login"||flow==="signup"?safeQuoteReturn(root.slice(1),body.get("next")):"";
  const notice=(status:string)=>back+"?"+new URLSearchParams(returnTo?{status,next:returnTo}:{status});
  const client = await identityClient(true);
  const config = authConfig();
  if (!client || !config) redirect(notice("unavailable"));

  const email = String(body.get("email") ?? "").trim();
  const password = String(body.get("password") ?? "");
  if (flow !== "reset" && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    redirect(notice("invalid"));
  }
  if (flow !== "forgot" && (password.length < (flow === "login" ? 1 : 12) || Buffer.byteLength(password) > 72)) {
    redirect(notice("invalid"));
  }

  if (flow === "login") {
    const result = await client.auth.signInWithPassword({ email, password });
    if (result.error) redirect(notice("failed"));
    if(!result.data.user?.email_confirmed_at||result.data.user.is_anonymous)redirect(notice("unverified"));
    redirect(await postAuthDestination(client,root==="/hi"?"hi":"en",result.data.user.id,returnTo));
  }

  if (flow === "signup") {
    const jar=await cookies();
    if(returnTo)jar.set("foodzeno-email-next",returnTo,{httpOnly:true,secure:config.secureCookies,sameSite:"lax",path:"/",maxAge:3600});else jar.delete("foodzeno-email-next");
    const result = await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: confirmationUrl(config.site, `${root}/auth/callback`, false) },
    });
    if (result.error && result.error.status !== 422) redirect(notice("failed"));
    if (result.data.session) {
      await client.auth.signOut({ scope: "local" });
    }
    redirect(notice("email"));
  }

  if (flow === "forgot") {
    await client.auth.resetPasswordForEmail(email, {
      redirectTo: confirmationUrl(config.site, `${root}/auth/callback`, true),
    });
    redirect(`${back}?status=email`);
  }

  const result = await client.auth.updateUser({ password });
  if (result.error) redirect(notice("failed"));
  redirect(`${root}/account?status=password`);
}

export async function endSession(locale: string) {
  const root = localePath(locale);
  const client = await identityClient(true);
  if (!client) redirect(`${root}/auth/login?status=unavailable`);
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) redirect(`${root}/account?status=logout-error`);
  redirect(`${root}/auth/login`);
}

export async function createOrganisation(locale: string, body: FormData) {
  const root = localePath(locale);
  const client = await identityClient(true);
  if (!client) redirect(`${root}/auth/login?status=unavailable`);
  const { data } = await client.auth.getUser();
  if (!data.user?.email_confirmed_at) redirect(`${root}/auth/login?status=unverified`);

  const name = String(body.get("name") ?? "").trim();
  const next=safeQuoteReturn(root.slice(1),body.get("next"));
  const back=(status:string)=>`${root}/account?`+new URLSearchParams(next?{status,next}:{status});
  if (name.length < 2 || name.length > 120) redirect(back("invalid"));

  const { data: organisationId,error } = await client.rpc("create_organisation", { organisation_name: name });
  if (error) redirect(back("organisation-error"));
  if(!next&&body.get("purpose")==="business"&&typeof organisationId==="string"&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(organisationId))redirect(root+"/account/business/"+organisationId+"?status=created");
  redirect(next||back("organisation"));
}

export async function startGoogleIdentity(locale: string, body: FormData) {
  const root = localePath(locale);
  const next = safeQuoteReturn(root.slice(1), body.get("next"));
  const back = root + "/auth/login?" + new URLSearchParams(next ? {status:"google-error",next} : {status:"google-error"});
  const config = authConfig();
  const client = await identityClient(true);
  if (!config || !client || (process.env.VERCEL_ENV === "production" && !config.secureCookies)) redirect(back);
  const callback = new URL("/en/auth/google/callback", config.site);
  const jar = await cookies();
  const {data,error} = await client.auth.signInWithOAuth({provider:"google",options:{redirectTo:callback.href,skipBrowserRedirect:true}});
  if (error || !data.url) { jar.delete("foodzeno-google-intent"); redirect(back); }
  jar.set("foodzeno-google-intent", JSON.stringify({locale:root.slice(1),next}), {httpOnly:true,secure:config.secureCookies,sameSite:"lax",path:"/",maxAge:600});
  redirect(data.url);
}
