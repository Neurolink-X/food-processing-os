"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function requestRepeatQuote(locale:string,source:string,body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",base=root+"/account/rfqs";
 if(!uuid.test(source))redirect(base);
 const route=base+"?request="+source;
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(name:string)=>String(body.get(name)??"").trim();
 const key=field("key"),quantity=field("quantity"),city=field("city"),needed=field("needed"),details=field("details");
 if(!uuid.test(key)||!/^\d{1,9}(?:\.\d{1,3})?$/.test(quantity)||!/^\d{4}-\d{2}-\d{2}$/.test(needed)||city.length<2||city.length>120||details.length<3||details.length>1000)redirect(route+"&status=failed");
 const [sourceOrder,sourceRequest]=await Promise.all([
  client.from("ingredient_purchase_orders").select("buyer_id,supplier_id").eq("rfq_id",source).maybeSingle(),
  client.from("ingredient_rfqs").select("buyer_id,supplier_id,listing_id").eq("id",source).maybeSingle()
 ]);
 const purchase=sourceOrder.data,rfq=sourceRequest.data;
 if(sourceOrder.error||sourceRequest.error||!purchase||!rfq||purchase.buyer_id!==rfq.buyer_id||purchase.supplier_id!==rfq.supplier_id)redirect(route+"&status=failed");
 const membership=await client.from("organisation_memberships").select("role").eq("organisation_id",purchase.buyer_id).eq("user_id",session.data.user.id).maybeSingle();
 if(membership.error||!["owner","manager"].includes(membership.data?.role??""))redirect(route+"&status=failed");
 const result=await client.rpc("request_ingredient_quotes",{request_key:key,buyer:purchase.buyer_id,listings:[rfq.listing_id],quantity,city,needed,details});
 if(result.error||typeof result.data!=="string"||!uuid.test(result.data))redirect(route+"&status=failed");
 redirect(base+"?request="+result.data+"&status=saved");
}
