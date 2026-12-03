"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function changeProcurement(locale:string,org:string,command:"configure"|"request"|"approve"|"reject"|"save"|"remove",body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en";
 if(!uuid.test(org))redirect(root+"/account");
 const route=root+"/account/procurement/"+org;
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const read=(key:string)=>String(body.get(key)??"").trim();
 const fail=()=>redirect(route+"?status=error");
 let result;
 if(command==="configure"){
  const cap=read("cap");
  if(cap&&!/^\d{1,22}(?:\.\d{1,2})?$/.test(cap))return fail();
  result=await client.rpc("configure_procurement",{buyer:org,require_approval:body.get("approval")==="yes",monthly_cap:cap||null});
 }else{
  const request=read("request"),revision=Number(read("revision"));
  if(!uuid.test(request))return fail();
  if(command==="save"||command==="remove")result=await client.rpc("save_procurement_supplier",{buyer:org,request_id:request,keep:command==="save"});
  else{
   if(!Number.isInteger(revision)||revision<1||revision>2147483647)return fail();
   if(command==="request")result=await client.rpc("request_procurement_approval",{buyer:org,request_id:request,quote_revision:revision});
   else if(command==="approve"||command==="reject"){
    const note=read("note");
    if(note.length<3||note.length>500)return fail();
    result=await client.rpc("review_procurement_approval",{buyer:org,request_id:request,quote_revision:revision,outcome:command==="approve"?"approved":"rejected",note});
   }else return fail();
  }
 }
 redirect(route+"?status="+(result.error?"error":"saved"));
}
