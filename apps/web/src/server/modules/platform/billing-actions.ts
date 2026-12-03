"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function recordBilling(locale:string,command:"fee"|"period"|"upi-review"|"commission-assign",body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en",back=root+"/account/billing";
 const client=await identityClient(true),session=await client?.auth.getUser();if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(k:string)=>{const v=body.get(k);return typeof v==="string"?v.trim():""};
 const key=field("key");if(command!=="upi-review"&&command!=="commission-assign"&&!uuid.test(key))redirect(back+"?status=error");
 let result;
 switch(command){
 case "commission-assign":if(!uuid.test(field("order"))||!uuid.test(field("fee")))redirect(back+"?status=error");result=await client.rpc("assign_order_commission",{target:field("order"),fee:field("fee"),agreement:field("agreement")});break;
 case "upi-review":if(!uuid.test(field("order")))redirect(back+"?status=error");result=await client.rpc("review_order_upi",{target:field("order"),outcome:field("outcome"),reference:field("evidence")});break;
 case "fee":result=await client.rpc("record_platform_fee",{record_key:key,fee_kind:field("kind"),fee_code:field("code"),effective:field("effective"),fee_amount:field("amount"),details:field("note")});break;
 case "period":if(!uuid.test(field("org"))||!uuid.test(field("plan")))redirect(back+"?status=error");result=await client.rpc("record_subscription_period",{record_key:key,org:field("org"),plan:field("plan"),starts:field("start"),ends:field("end"),reference:field("reference"),details:field("note")});break;
 default:redirect(back+"?status=error");
 }
 redirect(back+"?status="+(result.error?"error":"saved"));
}
