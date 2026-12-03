"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function updateRenewal(locale:string,command:"request"|"review",body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en",back=root+"/account/billing";
 const client=await identityClient(true),session=await client?.auth.getUser();if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(k:string)=>{const v=body.get(k);return typeof v==="string"?v.trim():""};
 const key=field("key");if(!uuid.test(key))redirect(back+"?status=error");
 let result;
 if(command==="request"){
 const org=field("org"),payload=field("offer");if(!uuid.test(org)||payload.length>1000||field("confirm")!=="yes")redirect(back+"?status=error");
 let offer:unknown;try{offer=JSON.parse(payload)}catch{redirect(back+"?status=error")}
 result=await client.rpc("request_subscription_renewal",{record_key:key,org,offer,reference:field("reference")});
 }else if(command==="review"){
 result=await client.rpc("review_subscription_renewal",{target:key,outcome:field("outcome"),observed_credit:field("credit")||null,evidence:field("evidence")});
 }else redirect(back+"?status=error");
 redirect(back+"?status="+(result.error?"error":"saved"));
}
