import {cache} from "react";
import {createClient} from "@supabase/supabase-js";
import {defaultMode,isModeState,type ModeState} from "../../../lib/business-modes";
export const publicBusinessMode=cache(async():Promise<ModeState|null>=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return defaultMode;
 try{
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}});
 const {data,error}=await client.rpc("current_business_mode");const row=Array.isArray(data)?data[0]:null;
 return !error&&isModeState(row)?row:null;
 }catch{return null}
});
