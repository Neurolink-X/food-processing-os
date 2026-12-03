import {createClient} from "@supabase/supabase-js";
import {authConfig} from "../../../server/modules/identity/config";
import {isModeState} from "../../../lib/business-modes";
export const dynamic="force-dynamic";
let cached:{ready:boolean;until:number}|null=null;
let pending:Promise<boolean>|null=null;
async function probe(){
 const config=authConfig();if(!config)return false;
 try{
  const client=createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const result=await client.rpc("current_business_mode").abortSignal(AbortSignal.timeout(3000));
  return !result.error&&Array.isArray(result.data)&&isModeState(result.data[0]);
 }catch{return false;}
}
async function ready(){
 if(cached&&Date.now()<cached.until)return cached.ready;
 if(!pending)pending=probe().then(result=>{cached={ready:result,until:Date.now()+(result?10000:3000)};return result;}).finally(()=>{pending=null});
 return pending;
}
export async function GET(){
 const available=await ready();
 return Response.json({status:available?"ready":"unavailable"},{status:available?200:503,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
