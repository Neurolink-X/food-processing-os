"use server";

import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "../identity/client";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function changeFulfilment(
  locale: string, request: string, order: string, command: "report" | "review" | "dispatch" | "receive" | "observation" | "upi" | "commission-accept" | "dispatch-part" | "receive-part" | "observation-part", body: FormData,
) {
  const root = isLocale(locale) ? `/${locale}` : "/en";
  if (!uuid.test(request) || !uuid.test(order)) redirect(`${root}/account/rfqs`);
  const route = `${root}/account/rfqs?request=${request}`;
  const client = await identityClient(true);
  const session = await client?.auth.getUser();
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`${root}/auth/login`);
  const field = (key: string) => {
    const value = body.get(key);
    return typeof value === "string" ? value.trim() : "";
  };

  let result;
  switch (command) {
    case "commission-accept":result=await client.rpc("accept_order_commission",{target:order});break;
    case "upi":
      result=await client.rpc("propose_order_upi",{target:order,upi:field("upi"),name:field("payee")});break;
    case "report":
      result = await client.rpc("report_ingredient_bank_transfer", {
        target_order: order, report_key: field("key"), bank_reference: field("reference"), address: field("address"),
      });
      break;
    case "review":
      result = await client.rpc("review_ingredient_bank_transfer", {
        target_report: field("report"), decision: field("decision"), observed_credit: field("credit") || null, note: field("note"),
      });
      break;
    case "dispatch-part": {
      const key=field("key"),amount=field("amount");
      if(!uuid.test(key)||!/^\d{1,9}(?:\.\d{1,3})?$/.test(amount))redirect(route+"&fulfilment=error");
      result=await client.rpc("dispatch_ingredient_part",{target_order:order,part_key:key,amount,carrier_name:field("carrier"),tracking_code:field("tracking")});
      break;
    }
    case "receive-part": {
      const key=field("key");
      if(!uuid.test(key))redirect(route+"&fulfilment=error");
      result=await client.rpc("receive_ingredient_part",{part_key:key});
      break;
    }
    case "dispatch":
      result = await client.rpc("dispatch_ingredient_order", {
        target_order: order, carrier_name: field("carrier"), tracking_code: field("tracking"),
      });
      break;
    case "observation-part":
    case "observation": {
      const observed=field("observed");
      if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(observed))redirect(route+"&fulfilment=error");
      const payload={event_key:field("key"),target_order:order,kind:field("kind"),observed:observed+(observed.length===16?":00":"")+"+05:30",place:field("place"),evidence:field("evidence"),details:field("note"),temperature:field("temperature")||null};
      if(command==="observation-part"){
        const part=field("part");if(!uuid.test(part)||!uuid.test(payload.event_key))redirect(route+"&fulfilment=error");
        result=await client.rpc("record_part_shipment_observation",{...payload,target_part:part});
      }else result=await client.rpc("record_shipment_observation",payload);
      break;
    }
    case "receive":
      result = await client.rpc("confirm_ingredient_delivery", { target_order: order });
      break;
    default:
      redirect(route);
  }
  redirect(`${route}&fulfilment=${result.error ? "error" : "saved"}`);
}
