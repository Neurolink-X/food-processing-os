"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function correctWorkspace(locale:string,user:string,body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en";
 if(!uuid.test(user))redirect(root+"/account/control");
 const path=root+"/account/control/roles/"+user;
 const field=(name:string)=>String(body.get(name)??"").trim();
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at||session.data.user.is_anonymous)redirect(root+"/auth/login");
 const org=field("org"),command=field("command"),revision=Number(field("revision")),value=field("value"),reason=field("reason");
 if(field("confirm")!=="yes"||!["business_setup","business_type","staff_role"].includes(command)||(command!=="business_setup"&&!uuid.test(org))||(command==="business_setup"&&org)||!Number.isInteger(revision)||revision<0||revision>2147483647||reason.length<5||reason.length>500)redirect(path+"?status=invalid");
 const {error}=await client.rpc("admin_correct_workspace",{target_user:user,target_org:org||null,command,expected_revision:revision,expected_role:field("expected_role")||null,new_value:value,profile_name:field("name"),profile_city:field("city"),profile_region:field("region"),reason_text:reason});
 redirect(path+"?status="+(error?(error.code==="55000"?"refresh":"error"):"saved"));
}
