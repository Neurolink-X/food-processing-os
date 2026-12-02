"use server";

import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "./client";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function teamSession(locale: string, id: string) {
  const root = isLocale(locale) ? `/${locale}` : "/en";
  const account = `${root}/account`;
  if (!uuid.test(id)) redirect(`${account}?status=team-error`);

  const client = await identityClient(true);
  if (!client) redirect(`${root}/auth/login?status=unavailable`);
  const { data } = await client.auth.getUser();
  if (!data.user?.email_confirmed_at) redirect(`${root}/auth/login?status=unverified`);
  return { account, client };
}

export async function inviteMember(locale: string, organisationId: string, body: FormData) {
  const { account, client } = await teamSession(locale, organisationId);
  const email = String(body.get("email") ?? "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect(`${account}?status=invalid-invite`);
  }
  const { error } = await client.rpc("invite_member", {
    target_organisation: organisationId,
    target_email: email,
  });
  if (error) redirect(`${account}?status=${error.code === "22023" ? "invalid-invite" : "team-error"}`);
  redirect(`${account}?status=invited`);
}

export async function acceptInvitation(locale: string, invitationId: string) {
  const { account, client } = await teamSession(locale, invitationId);
  const { error } = await client.rpc("accept_member_invitation", { target_invitation: invitationId });
  if (error) redirect(`${account}?status=team-error`);
  redirect(`${account}?status=joined`);
}

export async function revokeInvitation(locale: string, invitationId: string) {
  const { account, client } = await teamSession(locale, invitationId);
  const { error } = await client.rpc("revoke_member_invitation", { target_invitation: invitationId });
  if (error) redirect(`${account}?status=team-error`);
  redirect(`${account}?status=revoked`);
}
