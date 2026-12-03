"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const date=/^\d{4}-\d{2}-\d{2}$/;
export async function changeSchedule(locale:string,org:string,command:"create"|"pause"|"resume"|"run"|"auto-on"|"auto-off",body:FormData){
 const root=isLocale(locale)?"/"+locale:"/en";
 if(!uuid.test(org))redirect(root+"/account");
 const route=root+"/account/procurement/"+org;
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const read=(n:string)=>String(body.get(n)??"").trim(),key=read("key");
 if(!uuid.test(key))redirect(route+"?status=error");
 let result;
 if(command==="create"){
  const source=read("source"),quantity=read("quantity"),frequency=Number(read("frequency")),lead=Number(read("lead")),first=read("first");
  if(!uuid.test(source)||!/^\d{1,9}(?:\.\d{1,3})?$/.test(quantity)||!Number.isInteger(frequency)||frequency<7||frequency>180||!Number.isInteger(lead)||lead<1||lead>90||!date.test(first))redirect(route+"?status=error");
  result=await client.rpc("create_procurement_schedule",{schedule_key:key,source_order:source,quantity,frequency,lead_time:lead,first_on:first});
 }else if(command==="pause"||command==="resume"){
  result=await client.rpc("set_procurement_schedule_enabled",{schedule_key:key,active:command==="resume"});
 }else if(command==="auto-on"||command==="auto-off"){
  result=await client.rpc("set_procurement_schedule_automatic",{schedule_key:key,automatic:command==="auto-on"});
 }else if(command==="run"){
  const due=read("due");if(!date.test(due))redirect(route+"?status=error");
  result=await client.rpc("run_procurement_schedule",{schedule_key:key,due_on:due});
 }else redirect(route);
 if(command==="run"&&!result.error&&typeof result.data==="string"&&uuid.test(result.data))redirect(root+"/account/rfqs?request="+result.data+"&status=saved");
 redirect(route+"?status="+(result.error?"error":"saved"));
}
