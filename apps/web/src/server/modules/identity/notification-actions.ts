"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "./client";
export async function updateNotification(locale:string,operation:"read"|"preference",body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",base=root+"/account/notifications";
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(n:string)=>String(body.get(n)??"");
 const category=field("category"),filter=field("filter"),unread=field("unread")==="yes";
 const route=base+"?"+new URLSearchParams({category:filter,unread:unread?"yes":"no"}).toString();
 let result;
 if(operation==="read"){
  const id=field("id");if(!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id))redirect(route+"&status=error");
  result=await client.rpc("mark_notification_read",{target_event:id});
 }else if(operation==="preference"){
  if(!["commerce","manufacturing","quality","finance","team"].includes(category)||!["yes","no"].includes(field("enabled")))redirect(route+"&status=error");
  result=await client.rpc("set_notification_preference",{target_category:category,active:field("enabled")==="yes"});
 }else redirect(route+"&status=error");
 redirect(route+"&status="+(result.error?"error":"saved"));
}
