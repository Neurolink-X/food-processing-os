"use server";

import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "../identity/client";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function updateTrace(locale: string, org: string, action: "intake" | "processing" | "recall", body: FormData) {
  const root = isLocale(locale) ? `/${locale}` : "/en";
  if (!uuid.test(org)) redirect(`${root}/account`);
  const client = await identityClient(true);
  const session = await client?.auth.getUser();
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`${root}/auth/login`);
  const route = `${root}/account/supplier/${org}/stock/trace`;
  const read = (key: string) => {
    const value = body.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const query = new URLSearchParams();
  const lot = read("lot");
  if (uuid.test(lot)) query.set("lot", lot);

  let result;
  switch (action) {
    case "intake":
      result = await client.rpc("record_farm_intake", {
        target_lot: lot, grower: read("grower"), place: read("place"), source_ref: read("reference"), received: read("received"),
      });
      break;
    case "processing": {
      const inputs = Object.fromEntries([...body.entries()].flatMap(([key, value]) =>
        key.startsWith("input:") && uuid.test(key.slice(6)) && typeof value === "string" && value.trim()
          ? [[key.slice(6), value.trim()]] : [],
      ));
      result = await client.rpc("record_ingredient_processing", {
        output_listing: read("listing"), batch: read("batch"), output_amount: read("quantity"), expiry: read("expiry"),
        process_description: read("note"), inputs,
      });
      if (!result.error && typeof result.data === "string") query.set("lot", result.data);
      break;
    }
    case "recall":
      result = await client.rpc("open_ingredient_recall", { target_lot: lot, recall_reason: read("reason") });
      break;
    default:
      redirect(route);
  }
  query.set("status", result.error ? "error" : "saved");
  redirect(`${route}?${query}`);
}
