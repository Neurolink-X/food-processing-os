"use server";

import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "../identity/client";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function updateOrderCase(locale: string, request: string, order: string, command: "open" | "advance", body: FormData) {
  const root = isLocale(locale) ? `/${locale}` : "/en";
  if (!uuid.test(request) || !uuid.test(order)) redirect(`${root}/account/rfqs`);
  const client = await identityClient(true);
  const session = await client?.auth.getUser();
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`${root}/auth/login`);

  const field = (key: string) => {
    const value = body.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const result = command === "open"
    ? field("part") ? await client.rpc("open_ingredient_part_case",{target_order:order,target_part:field("part"),case_key:field("key"),kind:field("category"),details:field("details")}) : await client.rpc("open_ingredient_order_case", {
      target_order: order, case_key: field("key"), kind: field("category"), details: field("details"),
    })
    : await client.rpc("advance_ingredient_order_case", {
      target_case: field("case"), transition: field("decision"), amount: field("amount") || null,
      reference: field("reference") || null, note: field("note") || null,
    });
  redirect(`${root}/account/rfqs?request=${request}&caseUpdate=${result.error ? "error" : "saved"}`);
}
