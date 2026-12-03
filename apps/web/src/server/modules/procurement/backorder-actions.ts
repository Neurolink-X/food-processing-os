"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function changeBackorder(locale:string,request:string,order:string,command:"propose"|"approve"|"reject"|"reserve",body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",base=root+"/account/rfqs";
 if(!uuid.test(request)||!uuid.test(order))redirect(base);
 const route=base+"?request="+request;
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(name:string)=>String(body.get(name)??"").trim();
 let result;
 if(command==="propose"){
  const estimated=field("estimated"),details=field("note");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(estimated)||details.length<5||details.length>500)redirect(route+"&backorder=error");
  result=await client.rpc("propose_ingredient_backorder",{target_order:order,estimated,details});
 }else if(command==="reserve"){
  const key=field("key");if(!uuid.test(key))redirect(route+"&backorder=error");
  result=await client.rpc("reserve_backorder_stock",{target_order:order,event_key:key});
 }else if(command==="approve"||command==="reject"){
  const note=field("note");if(note.length<3||note.length>500)redirect(route+"&backorder=error");
  result=await client.rpc("decide_ingredient_backorder",{target_order:order,outcome:command==="approve"?"approved":"rejected",note});
 }else redirect(route);
 redirect(route+"&backorder="+(result.error?"error":"saved"));
}
