"use server";

import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "../identity/client";

export async function updateCollection(locale: string, command: "add" | "close" | "propose" | "advance", body: FormData) {
  const root = isLocale(locale) ? `/${locale}` : "/en";
  const client = await identityClient(true);
  const session = await client?.auth.getUser();
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`${root}/auth/login`);
  const field = (key: string) => {
    const value = body.get(key);
    return typeof value === "string" ? value.trim() : "";
  };

  let result;
  switch (command) {
    case "add":
    case "close":
      result = await client.rpc("save_harvest_centre", {
        target_org: field("org"), centre_key: field("centre"), centre_name: field("name") || null,
        centre_address: field("address") || null, should_close: command === "close",
      });
      break;
    case "propose":
      result = await client.rpc("propose_harvest_pickup", {
        target_enquiry: field("enquiry"), pickup_key: field("key"), target_centre: field("centre"), pickup_date: field("pickupOn"),
      });
      break;
    case "advance":
      result = await client.rpc("advance_harvest_pickup", {
        target_pickup: field("pickup"), operation: field("operation"), gross: field("gross") || null,
        tare: field("tare") || null, evidence: field("evidence") || null,
      });
      break;
    default:
      redirect(`${root}/account/sourcing`);
  }

  redirect(`${root}/account/sourcing?collection=${result.error ? "error" : "saved"}`);
}
