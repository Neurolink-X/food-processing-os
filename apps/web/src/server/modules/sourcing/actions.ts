"use server";

import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "../identity/client";

export async function updateHarvest(locale: string, command: "publish" | "close" | "enquire" | "reply" | "end", body: FormData) {
  const root = isLocale(locale) ? `/${locale}` : "/en";
  const url = `${root}/account/sourcing`;
  const client = await identityClient(true);
  const session = await client?.auth.getUser();
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`${root}/auth/login`);
  const field = (name: string) => {
    const value = body.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const query = new URLSearchParams();
  let result;
  switch (command) {
    case "publish":
      result = await client.rpc("publish_harvest", {
        offer_key: field("key"), target_org: field("org"), crop_name: field("crop"), crop_grade: field("grade"),
        place: field("place"), starts: field("starts"), ends: field("ends"), quantity: field("quantity"), asking_price: field("price"),
      });
      break;
    case "close":
      result = await client.rpc("close_harvest", { target_offer: field("offer") });
      break;
    case "enquire":
      result = await client.rpc("request_harvest_enquiry", {
        enquiry_key: field("key"), target_offer: field("offer"), buyer: field("org"), quantity: field("quantity"),
        country: field("country"), place: field("place"), needed: field("needed"), details: field("details"),
      });
      if (result.error) query.set("offer", field("offer"));
      break;
    case "reply":
    case "end":
      result = await client.rpc("update_harvest_enquiry", {
        target_enquiry: field("enquiry"), operation: command === "reply" ? "reply" : "close", reply: field("response") || null,
      });
      break;
    default:
      redirect(url);
  }
  query.set("status", result.error ? "error" : "saved");
  redirect(`${url}?${query}`);
}
