"use server";

import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "./client";
import { authConfig } from "./config";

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
  const client = await identityClient(true);
  const config = authConfig();
  if (!client || !config) redirect(`${back}?status=unavailable`);

  const email = String(body.get("email") ?? "").trim();
  const password = String(body.get("password") ?? "");
  if (flow !== "reset" && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    redirect(`${back}?status=invalid`);
  }
  if (flow !== "forgot" && (password.length < (flow === "login" ? 1 : 12) || Buffer.byteLength(password) > 72)) {
    redirect(`${back}?status=invalid`);
  }

  if (flow === "login") {
    const result = await client.auth.signInWithPassword({ email, password });
    if (result.error) redirect(`${back}?status=failed`);
    redirect(`${root}/account`);
  }

  if (flow === "signup") {
    const result = await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: confirmationUrl(config.site, `${root}/auth/callback`, false) },
    });
    if (result.error && result.error.status !== 422) redirect(`${back}?status=failed`);
    if (result.data.session) {
      await client.auth.signOut({ scope: "local" });
    }
    redirect(`${back}?status=email`);
  }

  if (flow === "forgot") {
    await client.auth.resetPasswordForEmail(email, {
      redirectTo: confirmationUrl(config.site, `${root}/auth/callback`, true),
    });
    redirect(`${back}?status=email`);
  }

  const result = await client.auth.updateUser({ password });
  if (result.error) redirect(`${back}?status=failed`);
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
  if (name.length < 2 || name.length > 120) redirect(`${root}/account?status=invalid`);

  const { error } = await client.rpc("create_organisation", { organisation_name: name });
  if (error) redirect(`${root}/account?status=organisation-error`);
  redirect(`${root}/account?status=organisation`);
}
