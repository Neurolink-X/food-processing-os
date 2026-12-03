"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function updateExport(locale:string,command:"quote"|"select"|"document"|"payment"|"reconcile"|"review"|"freight"|"freight-event",body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en",back=root+"/account/sourcing";
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(key:string)=>{const v=body.get(key);return typeof v==="string"?v.trim():""};
 const target=field("enquiry");if(!uuid.test(target))redirect(back+"?status=error");
 let result;
 switch(command){
 case "quote":result=await client.rpc("quote_export",{target,expected_revision:field("revision"),quote_currency:field("currency"),price:field("price"),freight_amount:field("freight"),insurance_amount:field("insurance"),other_amount:field("other"),term:field("term"),place:field("place"),hs:field("hs"),payment:field("payment"),validity:field("valid")});break;
 case "select":result=await client.rpc("select_export_quote",{target,chosen:field("revision")});break;
 case "document":result=await client.rpc("record_export_reference",{document_key:field("key"),target,kind:field("kind"),document_reference:field("reference"),document_issuer:field("issuer"),issue_date:field("date")});break;
 case "payment":result=await client.rpc("report_export_payment",{payment_key:field("key"),target,paid_amount:field("amount"),reference:field("reference"),paid_on:field("date")});break;
 case "reconcile":result=await client.rpc("reconcile_export_payment",{target:field("payment_id"),outcome:field("outcome"),evidence:field("evidence")});break;
 case "review":result=await client.rpc("review_export_document",{target:field("document_id"),expected_revision:field("revision"),outcome:field("outcome"),evidence:field("evidence")});redirect(root+"/account/export-review?status="+(result.error?"error":"saved"));
 case "freight":result=await client.rpc("save_export_freight",{target,expected_revision:field("revision"),mode:field("mode"),carrier_name:field("carrier"),booking:field("booking"),from_place:field("origin"),to_place:field("destination"),departure:field("departure"),arrival:field("arrival"),details:field("note")});break;
 case "freight-event":{
 const observed=field("observed");if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(observed))redirect(back+"?status=error");
 result=await client.rpc("record_export_freight_event",{event_key:field("key"),target,plan:field("revision"),kind:field("kind"),observed:observed+":00+05:30",place:field("place"),reference:field("reference"),details:field("note")});break;}
 default:redirect(back+"?status=error");
 }
 redirect(back+"?status="+(result.error?"error":"saved")+"#export-"+target);
}
