"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
export async function changeMaster(locale:string,command:"category"|"product"|"link",org:string,body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en";
 const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
 const back=command==="link"&&uuid.test(org)?`${root}/account/supplier/${org}`:`${root}/account/master-catalog`;
 const client=await identityClient(true);const user=await client?.auth.getUser();
 if(!client||!user?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(key:string)=>{const value=body.get(key);return typeof value==="string"?value.trim():""};
 const result=command==="category"?await client.rpc("create_ingredient_category",{category_en:field("en"),category_hi:field("hi")}):command==="product"?await client.rpc("create_master_ingredient",{category:field("category"),ingredient_en:field("en"),ingredient_hi:field("hi"),identity_spec:field("spec")}):await client.rpc("link_master_ingredient",{target_listing:field("listing"),target_master:field("master")});
 redirect(back+"?status="+(result.error?"failed":"saved"));
}
