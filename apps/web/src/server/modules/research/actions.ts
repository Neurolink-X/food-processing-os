"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function updateResearch(locale:string,command:"evidence"|"version",body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en",base=root+"/account/research";
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(k:string)=>{const v=body.get(k);return typeof v==="string"?v.trim():""};
 const org=field("org"),key=field("key");
 if(!uuid.test(org)||!uuid.test(key))redirect(base+"?status=error");
 const back=base+"?org="+org;
 let result;
 switch(command){
 case "evidence":{
 const url=field("url");let valid=false;
 try{const parsed=new URL(url);valid=parsed.protocol==="https:"&&!parsed.username&&!parsed.password&&url.length<=1000;}catch{}
 if(!valid)redirect(back+"&status=error");
 result=await client.rpc("record_research_evidence",{entry_key:key,org,subject:field("topic"),title:field("title"),url,observation_date:field("date"),region:field("region"),period:field("period"),summary:field("finding"),method:field("method"),caveats:field("limits")});break;
 }
 case "version":{
 const revision=Number(field("revision")),evidence=field("evidence");
 if(!Number.isSafeInteger(revision)||revision<0||(evidence&&!uuid.test(evidence)))redirect(back+"&status=error");
 result=await client.rpc("save_innovation_version",{project_key:key,org,project_name:field("name"),expected_revision:revision,idea:field("idea"),plan:field("plan"),results:field("results"),evidence:evidence||null});break;
 }
 default:redirect(back+"&status=error");
 }
 redirect(back+(command==="version"?"&project="+key:"")+"&status="+(result.error?"error":"saved"));
}
