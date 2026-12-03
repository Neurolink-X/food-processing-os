"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function changeAdvancedCatalog(locale:string,org:string,command:"definition"|"attribute"|"package"|"tier",body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en";
 if(command!=="definition"&&!uuid.test(org))redirect(root+"/account");
 const route=root+"/account/"+(command==="definition"?"master-catalog":"supplier/"+org+"/specifications");
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(n:string)=>String(body.get(n)??"").trim();
 const listing=field("listing"),destination=route+(uuid.test(listing)?"?listing="+listing+"&":"?");
 const fail=()=>redirect(destination+"status=failed");
 let result;
 if(command==="definition"){
  const category=field("category"),code=field("code"),kind=field("kind");
  if(!uuid.test(category)||!/^[a-z][a-z0-9_]{1,39}$/.test(code)||!["text","number","boolean"].includes(kind))return fail();
  result=await client.rpc("create_catalog_attribute",{category,attribute_code:code,english:field("en"),hindi:field("hi"),value_kind:kind,unit_name:field("unit")||null});
 }else{
  if(!uuid.test(listing))return fail();
  const owned=await client.from("ingredient_listings").select("id").eq("id",listing).eq("organisation_id",org).maybeSingle();
  if(owned.error||!owned.data)return fail();
  if(command==="attribute"){
   const attribute=field("attribute"),raw=field("value");
   if(!uuid.test(attribute))return fail();
   let value:unknown=null;
   if(field("remove")!=="yes"){
    const definition=await client.from("ingredient_attribute_definitions").select("kind").eq("id",attribute).maybeSingle();
    if(definition.error||!definition.data||!raw)return fail();
    if(definition.data.kind==="number"){if(!/^-?\d{1,12}(?:\.\d{1,8})?$/.test(raw))return fail();value=Number(raw);}
    else if(definition.data.kind==="boolean"){if(!["true","false"].includes(raw))return fail();value=raw==="true";}
    else value=raw;
   }
   result=await client.rpc("set_offer_attribute",{target_listing:listing,attribute,attribute_value:value});
  }else if(command==="package"){
   result=await client.rpc("set_offer_package",{target_listing:listing,package_sku:field("sku"),pack_material:field("material"),net_weight:field("weight"),weight_unit:field("unit"),enabled:field("active")==="yes"});
  }else if(command==="tier"){
   result=await client.rpc("set_offer_price_tier",{target_listing:listing,threshold:field("threshold"),price:field("remove")==="yes"?null:field("price")});
  }else return fail();
 }
 redirect(destination+"status="+(result.error?"failed":"saved"));
}
