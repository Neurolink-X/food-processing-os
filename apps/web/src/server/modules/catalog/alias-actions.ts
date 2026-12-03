"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
export async function updateCatalogAlias(locale:string,body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",route=root+"/account/master-catalog";
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(n:string)=>String(body.get(n)??"").trim(),master=field("master"),alias=field("alias"),operation=field("operation");
 if(!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(master)||alias.length<2||alias.length>120||!["add","remove"].includes(operation))redirect(route+"?status=failed");
 const result=await client.rpc("set_catalog_alias",{target_master:master,alias_text:alias,enabled:operation==="add"});
 redirect(route+"?status="+(result.error?"failed":"saved"));
}
