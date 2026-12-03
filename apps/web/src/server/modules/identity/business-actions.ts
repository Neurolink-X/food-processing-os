"use server";

import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "./client";

type Command = "save" | "submit" | "role" | "review";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function field(body: FormData, key: string) {
  const value = body.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function changeBusiness(locale: string, target: string, command: Command, body: FormData) {
  const root = isLocale(locale) ? `/${locale}` : "/en";
  if (!uuid.test(target)) redirect(`${root}/account`);
  const back = command === "review" ? `${root}/account/reviews` : `${root}/account/business/${target}`;
  const client = await identityClient(true);
  if (!client) redirect(`${root}/auth/login?status=unavailable`);
  const { data } = await client.auth.getUser();
  if (!data.user?.email_confirmed_at) redirect(`${root}/auth/login?status=unverified`);

  const version = Number(field(body, "revision"));
  if ((command === "save" || command === "submit") && (!Number.isSafeInteger(version) || version < 0 || version > 2147483647)) {
    redirect(`${back}?status=invalid`);
  }
  let error;
  switch (command) {
    case "save":
      ({ error } = await client.rpc("save_business_profile", {
        target_org: target, expected_revision: version, profile_name: field(body, "name"),
        profile_type: field(body, "type"), profile_city: field(body, "city"), profile_region: field(body, "region"),
      }));
      break;
    case "submit":
      ({ error } = await client.rpc("submit_business_review", { target_org: target, target_revision: version }));
      break;
    case "role": {
      const member = field(body, "member");
      if (!uuid.test(member)) redirect(`${back}?status=invalid`);
      ({ error } = await client.rpc("set_organisation_role", { target_org: target, target_member: member, new_role: field(body, "role") }));
      break;
    }
    case "review":
      ({ error } = await client.rpc("decide_business_review", { target_review: target, decision: field(body, "decision"), reviewer_note: field(body, "note") }));
      break;
    default:
      redirect(`${root}/account`);
  }
  const status = !error ? "saved" : error.code === "40001" || error.code === "55000" ? "refresh" : "failed";
  redirect(`${back}?status=${status}`);
}
