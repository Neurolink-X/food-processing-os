"use server";

import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "../identity/client";

export async function changeQuote(locale: string, command: "request" | "revise" | "accept" | "close", body: FormData) {
  const root = isLocale(locale) ? `/${locale}` : "/en";
  const route = `${root}/account/rfqs`;
  const client = await identityClient(true);
  const session = await client?.auth.getUser();
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`${root}/auth/login`);
  const read = (field: string) => {
    const value = body.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  const listing = read("listing");
  const requestId = read("request");
  const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
  const params = new URLSearchParams();
  if (uuid.test(listing)) params.set("listing", listing);
  if (uuid.test(requestId)) params.set("request", requestId);
  let result;
  switch (command) {
    case "request":
      result = await client.rpc("request_ingredient_quotes", {
        request_key: read("requestKey"), buyer: read("buyer"),
        listings: [listing, ...body.getAll("alternatives").filter((value): value is string => typeof value === "string")],
        quantity: read("quantity"), city: read("city"), needed: read("needed"), details: read("details"),
      });
      if (!result.error && typeof result.data === "string") {
        params.delete("listing");
        params.set("request", result.data);
      }
      break;
    case "revise":
      result = await client.rpc("quote_ingredient_request", {
        request_id: requestId, unit_price: read("price"), freight: read("freight"), tax: read("tax"),
        expiry: read("expiry"), quote_terms: read("terms"),
      });
      break;
    case "accept":
    case "close": {
      const revision = Number(read("revision"));
      if (command === "accept" && (!Number.isSafeInteger(revision) || revision < 1 || revision > 2147483647)) {
        params.set("status", "failed");
        redirect(`${route}?${params}`);
      }
      result = await client.rpc("finish_ingredient_request", {
        request_id: requestId, chosen_revision: command === "close" ? null : revision,
      });
      break;
    }
    default:
      redirect(route);
  }
  params.set("status", result.error ? "failed" : "saved");
  redirect(`${route}?${params}`);
}
