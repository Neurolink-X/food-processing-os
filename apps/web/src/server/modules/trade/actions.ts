"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function updateExport(locale:string,command:"quote"|"select"|"document",body:FormData){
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
 default:redirect(back+"?status=error");
 }
 redirect(back+"?status="+(result.error?"error":"saved")+"#export-"+target);
}
