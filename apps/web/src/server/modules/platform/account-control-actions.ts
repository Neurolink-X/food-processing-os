"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
export async function changeAccountControl(locale:string,operation:"restrict"|"rename",body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",route=root+"/account/control?view=users";
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(n:string)=>String(body.get(n)??"").trim(),target=field("target"),reason=field("reason");
 if(!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(target)||reason.length<5||reason.length>500||field("confirm")!=="yes")redirect(route+"&status=error");
 let result;
 if(operation==="restrict"&&["restrict","restore"].includes(field("state")))result=await client.rpc("set_account_restriction",{target,restricted_state:field("state")==="restrict",reason_text:reason});
 else if(operation==="rename")result=await client.rpc("rename_organisation_display",{target,expected_name:field("expected"),new_name:field("name"),reason_text:reason});
 else redirect(route+"&status=error");
 redirect(route+"&status="+(result.error?"error":"saved"));
}
