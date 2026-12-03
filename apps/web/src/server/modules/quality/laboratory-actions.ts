"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function updateLaboratory(locale:string,request:string,command:"sample"|"receive"|"result"|"open"|"complete"|"verify",body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en",base=root+"/account/services";
 if(!uuid.test(request))redirect(base);
 const route=base+"/laboratory/"+request,client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(n:string)=>String(body.get(n)??"").trim();
 const time=(n:string)=>{const v=field(n);if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(v))redirect(route+"?status=error");return v+(v.length===16?":00":"")+"+05:30"};
 const key=field("key"),sample=field("sample");
 if(!uuid.test(key))redirect(route+"?status=error");
 let result;
 if(command==="sample")result=await client.rpc("register_laboratory_sample",{target:request,sample_key:key,code:field("code"),batch:field("batch"),collected:time("date"),details:field("note")});
 else if(command==="receive")result=await client.rpc("receive_laboratory_sample",{sample_key:key,received:time("date"),evidence:field("note")});
 else if(command==="result"){
  if(!uuid.test(sample))redirect(route+"?status=error");
  result=await client.rpc("record_laboratory_result",{sample_key:sample,result_key:key,test_name:field("analyte"),test_method:field("method"),reading:field("reading"),reading_unit:field("unit"),min_value:field("min")||null,max_value:field("max")||null,tested:time("date"),report:field("reference")});
 }else if(["open","complete","verify"].includes(command))result=await client.rpc("advance_laboratory_capa",{result_key:key,operation:command,cause_note:field("cause")||null,plan_note:field("plan")||null,deadline:field("deadline")||null,evidence_note:field("note")||null});
 else redirect(route+"?status=error");
 redirect(route+"?status="+(result.error?"error":"saved"));
}
