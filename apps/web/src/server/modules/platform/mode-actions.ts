"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {isLocale} from "../../../locales/messages";
import {isMode,operationalModes} from "../../../lib/business-modes";
import {identityClient} from "../identity/client";
export async function saveBusinessMode(locale:string,body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en",back=root+"/account/platform";
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const mode=body.get("mode"),rev=Number(body.get("revision")),reason=body.get("reason");
 if(!isMode(mode)||!operationalModes.includes(mode)||!Number.isSafeInteger(rev)||rev<1||typeof reason!=="string"||reason.trim().length<5||reason.length>500||body.get("confirm")!=="yes")redirect(back+"?status=error");
 const result=await client.rpc("set_business_mode",{new_mode:mode,expected_revision:rev,change_reason:reason.trim()});
 if(!result.error)revalidatePath("/[locale]","layout");
 redirect(back+"?status="+(result.error?"error":"saved"));
}
