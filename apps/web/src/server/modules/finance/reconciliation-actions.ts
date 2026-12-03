"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function reconcileFinance(locale:string,org:string,operation:"credit"|"acknowledge"|"settlement",body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",route=root+"/account/"+(operation==="settlement"?"billing":"finance/"+org);
 if(operation!=="settlement"&&!uuid.test(org))redirect(root+"/account");
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(key:string)=>String(body.get(key)??"").trim(),id=field("id");
 if(!uuid.test(id))redirect(route+"?status=error");
 let result;
 if(operation==="credit"){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(field("date")))redirect(route+"?status=error");
  result=await client.rpc("record_credit_note",{target_case:id,document_number:field("number"),document_date:field("date"),source_evidence:field("evidence")});
 }else if(operation==="acknowledge")result=await client.rpc("acknowledge_credit_note",{target_case:id});
 else if(operation==="settlement"){
  if(!/^\d{1,22}(?:\.\d{1,2})?$/.test(field("amount")))redirect(route+"?status=error");
  result=await client.rpc("record_commission_settlement",{target_order:id,observed_credit:field("amount"),reference:field("reference"),source_evidence:field("evidence")});
 }else redirect(route+"?status=error");
 redirect(route+"?status="+(result.error?"error":"saved"));
}
