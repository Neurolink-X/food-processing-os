"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function submitCheckout(locale:string,body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en",base=root+"/account/checkout";
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const org=String(body.get("org")??""),key=String(body.get("key")??""),total=String(body.get("total")??"");
 if(!uuid.test(org)||!uuid.test(key)||!/^\d{1,25}\.\d{2}$/.test(total)||body.get("confirm")!=="yes")redirect(base+"?status=error");
 const chosen:Record<string,number>={};
 for(const value of body.getAll("quote")){
 if(typeof value!=="string")redirect(base+"?status=error");
 const [id,rev,...extra]=value.split(":");const n=Number(rev);
 if(extra.length||!uuid.test(id)||!Number.isSafeInteger(n)||n<1||n>2147483647||Object.hasOwn(chosen,id))redirect(base+"?status=error");
 chosen[id]=n;
 }
 if(Object.keys(chosen).length<1||Object.keys(chosen).length>10)redirect(base+"?status=error");
 const result=await client.rpc("checkout_ingredient_quotes",{checkout_key:key,buyer:org,chosen,expected_total:total});
 redirect(base+"?org="+org+"&status="+(result.error?"error":"saved"));
}
