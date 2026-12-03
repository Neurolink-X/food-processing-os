"use server";

import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "../identity/client";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function changeStock(locale: string, context: string, command: "sample" | "lot" | "state" | "reserve" | "release", body: FormData) {
  const root = isLocale(locale) ? `/${locale}` : "/en";
  if (!uuid.test(context)) redirect(`${root}/account`);
  const workspace = command === "lot" || command === "state";
  const url = workspace ? `${root}/account/supplier/${context}/stock?` : `${root}/account/rfqs?request=${context}&`;
  const client = await identityClient(true);
  const session = await client?.auth.getUser();
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`${root}/auth/login`);
  const field = (key: string) => {
    const value = body.get(key);
    return typeof value === "string" ? value.trim() : "";
  };

  let result;
  switch (command) {
    case "sample":
      result = await client.rpc("advance_ingredient_sample", { target_request: context, transition: field("transition"), detail: field("detail") });
      break;
    case "lot":
      result = await client.rpc("record_ingredient_lot", { target_listing: field("listing"), batch: field("batch"), amount: field("amount"), expiry: field("expiry") });
      break;
    case "state":
      result = await client.rpc("set_ingredient_lot_state", { target_lot: field("lot"), state: field("state"), note: field("note") });
      break;
    case "reserve":
    case "release":
      result = await client.rpc("reserve_ingredient_stock", { target_order: field("order"), should_reserve: command === "reserve", reservation_key: field("key") });
      break;
    default:
      redirect(`${root}/account`);
  }
  redirect(`${url}stock=${result.error ? command === "sample" ? "sample-error" : "error" : "saved"}`);
}
