"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
export async function recordDispute(locale:string,body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",route=root+"/account/disputes",field=(n:string)=>String(body.get(n)??"").trim();
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
 if(!uuid.test(field("case"))||!uuid.test(field("key"))||!["investigating","recommend_resolution","refer_external","review_closed"].includes(field("action"))||field("note").length<5||field("note").length>1000)redirect(route+"?status=error");
 const result=await client.rpc("record_dispute_review",{target_case:field("case"),event_key:field("key"),review_action:field("action"),review_note:field("note")});
 redirect(route+"?status="+(result.error?"error":"saved"));
}
