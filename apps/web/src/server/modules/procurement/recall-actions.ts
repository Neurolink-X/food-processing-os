"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function acknowledgeRecall(locale:string,request:string,order:string,recall:string,body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en";
 if(![request,order,recall].every(value=>uuid.test(value)))redirect(root+"/account/rfqs");
 const client=await identityClient(true);const session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const note=body.get("note"),confirmed=body.get("confirmed")==="yes";
 if(typeof note!=="string"||!confirmed||note.trim().length<3||note.trim().length>500)redirect(`${root}/account/rfqs?request=${request}&recallUpdate=error`);
 const result=await client.rpc("acknowledge_ingredient_recall",{target_recall:recall,target_order:order,observation:note.trim()});
 redirect(`${root}/account/rfqs?request=${request}&recallUpdate=${result.error?"error":"saved"}`);
}
