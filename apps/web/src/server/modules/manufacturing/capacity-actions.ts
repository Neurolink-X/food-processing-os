"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function changeCapacity(locale:string,org:string,command:"register"|"maintenance"|"complete"|"assign",body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",base=root+"/account/manufacturing";
 if(!uuid.test(org))redirect(base);
 const field=(name:string)=>String(body.get(name)??"").trim(),project=field("project");
 const route=command==="assign"&&uuid.test(project)?base+"?project="+project+"&":base+"/capacity/"+org+"?";
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const key=field("key"),machine=field("machine");
 let result;
 if(command==="register"){
  if(!uuid.test(key))redirect(route+"status=error");
  result=await client.rpc("register_manufacturing_machine",{target_org:org,machine_key:key,machine_code:field("code"),machine_name:field("name"),capacity:field("capacity")});
 }else if(command==="maintenance"){
  if(!uuid.test(machine)||!uuid.test(key))redirect(route+"status=error");
  result=await client.rpc("plan_machine_maintenance",{machine_key:machine,maintenance_key:key,start_day:field("start"),end_day:field("end"),maintenance_kind:field("kind"),details:field("note")});
 }else if(command==="complete"){
  if(!uuid.test(key))redirect(route+"status=error");
  result=await client.rpc("complete_machine_maintenance",{maintenance_key:key,completion_evidence:field("evidence")});
 }else if(command==="assign"){
  if(!uuid.test(project)||!uuid.test(machine))redirect(route+"status=error");
  result=await client.rpc("assign_manufacturing_machine",{target:project,machine_key:machine,production_day:field("date")});
 }else redirect(route+"status=error");
 redirect(route+"status="+(result.error?"error":"saved"));
}
