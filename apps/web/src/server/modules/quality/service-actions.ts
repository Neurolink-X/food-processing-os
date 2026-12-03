"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
export async function changeIndustryService(locale:string,command:"offer"|"review"|"request"|"advance",body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en",back=root+"/account/services";
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const f=(key:string)=>{const value=body.get(key);return typeof value==="string"?value.trim():""};
 let result;
 switch(command){
 case "offer":result=await client.rpc("submit_industry_offer",{offer_key:f("key"),org:f("org"),service_kind:f("kind"),service_title:f("title"),service_scope:f("scope"),evidence_issuer:f("issuer"),evidence_reference:f("reference"),expiry:f("expiry")});break;
 case "review":result=await client.rpc("review_industry_offer",{target:f("key"),decision:f("decision"),note:f("note")});break;
 case "request":result=await client.rpc("request_industry_service",{request_key:f("key"),buyer:f("buyer"),offer:f("offer"),subject_name:f("subject"),requirements:f("details"),units:f("quantity"),due:f("due")});break;
 case "advance":result=await client.rpc("advance_industry_service",{target:f("key"),operation:f("operation"),amount:f("amount")||null,validity:f("expiry")||null,reference:f("reference")||null,note:f("note")||null});break;
 default:redirect(back+"?status=error");
 }
 redirect(back+"?status="+(result.error?"error":"saved"));
}
