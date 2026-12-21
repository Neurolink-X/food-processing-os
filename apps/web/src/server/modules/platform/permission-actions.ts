"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
export async function changePlatformPermission(locale:string,body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",route=root+"/account/control";
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at||session.data.user.is_anonymous)redirect(root+"/auth/login");
 const field=(name:string)=>String(body.get(name)??"").trim();
 const back=route+"?view="+(field("return_view")==="permissions"?"permissions":"users");
 const email=field("email"),cap=field("cap"),reason=field("reason"),decision=field("decision");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!["overview","directory","mode","finance","business_review","export_review","dispute_review"].includes(cap)||!["grant","revoke"].includes(decision)||reason.length<5||reason.length>500||field("confirm")!=="yes")redirect(back+"&status=error");
 const result=await client.rpc("set_platform_capability",{target_email:email,cap,enabled:decision==="grant",reason});
 redirect(back+"&status="+(result.error?"error":"saved"));
}
