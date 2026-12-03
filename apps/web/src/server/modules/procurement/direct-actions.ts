"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function saveDirect(locale:string,org:string,body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",route=root+"/account/supplier/"+org+"/direct";
 if(!uuid.test(org))redirect(root+"/account");
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(n:string)=>String(body.get(n)??"").trim(),listing=field("listing");
 if(!uuid.test(listing))redirect(route+"?status=error");
 const owned=await client.from("ingredient_listings").select("id").eq("id",listing).eq("organisation_id",org).maybeSingle();
 if(!owned.data||owned.error)redirect(route+"?status=error");
 const r=await client.rpc("save_direct_offer",{listing,channel_key:field("channel"),weight:field("weight"),price:field("price"),tax:field("tax"),delivery_fee:field("freight"),destination:field("city"),days:Number(field("days")),conditions:field("terms"),enabled:field("active")==="yes"});
 redirect(route+"?status="+(r.error?"error":"saved"));
}
export async function checkoutDirect(locale:string,body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",route=root+"/account/direct";
 const client=await identityClient(true),session=await client?.auth.getUser();if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(n:string)=>String(body.get(n)??"").trim();
 const buyer=field("buyer"),offer=field("offer"),key=field("key"),revision=Number(field("revision")),count=Number(field("count")),total=field("total");
 if(![buyer,offer,key].every(v=>uuid.test(v))||!Number.isSafeInteger(revision)||revision<1||!Number.isInteger(count)||count<1||count>100||!/^\d{1,22}(?:\.\d{1,2})?$/.test(total))redirect(route+"?status=error");
 const r=await client.rpc("checkout_direct_offer",{buyer,offer,expected_revision:revision,pack_count:count,expected_total:total,request_key:key});
 if(r.error||typeof r.data!=="string"||!uuid.test(r.data))redirect(route+"?status=error");
 redirect(root+"/account/rfqs?request="+r.data);
}

export async function cancelDirect(locale:string,request:string,order:string,body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en";
 if(!uuid.test(request)||!uuid.test(order))redirect(root+"/account/rfqs");
 const route=root+"/account/rfqs?request="+request;
 const client=await identityClient(true),session=await client?.auth.getUser();if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const reason=String(body.get("reason")??"").trim();
 if(reason.length<5||reason.length>500||body.get("confirm")!=="yes")redirect(route+"&fulfilment=error");
 const result=await client.rpc("cancel_direct_order",{target_order:order,reason_text:reason});
 redirect(route+"&fulfilment="+(result.error?"error":"saved"));
}
