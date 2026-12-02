"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "../identity/client";

export async function changeCatalog(locale: string, org: string, command: "evidence" | "draft" | "publish" | "review", body: FormData) {
  const root = isLocale(locale) ? `/${locale}` : "/en";
  if (command !== "review" && !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(org)) redirect(`${root}/account`);
  const back = command === "review" ? `${root}/account/evidence` : `${root}/account/supplier/${org}`;
  const client = await identityClient(true);
  const session = await client?.auth.getUser();
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`${root}/auth/login`);

  const field = (key: string) => {
    const value = body.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  let result;
  switch (command) {
    case "evidence":
      result = await client.rpc("submit_supplier_evidence", { target_org: org, issuer_name: field("issuer"), evidence_reference: field("reference"), expiry: field("expiry") });
      break;
    case "draft":
      result = await client.rpc("create_ingredient_listing", { target_org: org, listing_name: field("name"), summary: field("description"), min_kg: field("min"), price_inr: field("price") });
      break;
    case "publish":
      result = await client.rpc("set_ingredient_published", { target_listing: field("listing"), should_publish: field("publish") === "yes" });
      break;
    case "review":
      result = await client.rpc("decide_supplier_evidence", { target_evidence: field("id"), decision: field("decision"), note: field("note") });
      break;
    default:
      redirect(back);
  }
  if (!result.error) revalidatePath("/[locale]/ingredients", "page");
  redirect(`${back}?status=${result.error ? "failed" : "saved"}`);
}
