"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function updateManufacturing(locale:string,command:"request"|"quote"|"select"|"close"|"bom"|"agreement"|"confirm-agreement"|"schedule"|"complete-run"|"label-draft"|"label-review",body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en",base=root+"/account/manufacturing";
 const client=await identityClient(true);const session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(key:string)=>{const value=body.get(key);return typeof value==="string"?value.trim():""};
 const project=field("project");
 if(!uuid.test(project))redirect(base+"?status=error");
 let result;
 switch(command){
 case "request":result=await client.rpc("request_manufacturing",{project_key:project,buyer:field("buyer"),maker:field("maker"),project_kind:field("kind"),product_name:field("product"),qty:field("quantity"),pack:field("pack"),details:field("details"),needed:field("needed")});break;
 case "quote":result=await client.rpc("quote_manufacturing",{target:project,expected_revision:field("revision"),production:field("production"),setup:field("setup"),pack:field("packaging"),freight:field("freight"),tax:field("tax"),days:field("days"),validity:field("validity"),quote_terms:field("terms")});break;
 case "bom":{
 const parts=[];
 for(let i=0;i<12;i++){
 const listing=field("material"+i),kg=field("kg"+i),cost_per_kg=field("price"+i);
 if(!listing&&!kg&&!cost_per_kg)continue;
 if(!uuid.test(listing)||!kg||!cost_per_kg)redirect(base+"?project="+project+"&status=error");
 parts.push({listing,kg,cost_per_kg});
 }
 result=await client.rpc("record_manufacturing_bom",{target:project,expected_revision:field("revision"),output_kg:field("output"),parts,plan_note:field("note")});break;
 }
 case "agreement":
 if(field("confirm")!=="yes")redirect(base+"?project="+project+"&status=error");
 result=await client.rpc("record_manufacturing_agreement",{target:project,expected_revision:field("revision"),external_reference:field("reference"),agreed_terms:field("terms")});break;
 case "confirm-agreement":
 if(field("confirm")!=="yes")redirect(base+"?project="+project+"&status=error");
 result=await client.rpc("confirm_manufacturing_agreement",{target:project,expected_revision:field("revision")});break;
 case "schedule":result=await client.rpc("schedule_manufacturing",{target:project,plan_revision:field("revision"),output_product:field("listing"),production_date:field("date")});break;
 case "complete-run":{
 const inputs:Record<string,string>={};
 for(let i=0;i<12;i++){const lot=field("lot"+i),kg=field("kg"+i);if(!lot&&!kg)continue;if(!uuid.test(lot)||!kg||Object.hasOwn(inputs,lot))redirect(base+"?project="+project+"&status=error");inputs[lot]=kg;}
 result=await client.rpc("complete_manufacturing_run",{target:project,batch:field("batch"),output_kg:field("quantity"),expiry:field("expiry"),process_note:field("note"),inputs});break;
 }
 case "label-draft":result=await client.rpc("save_private_label_draft",{target:project,expected_revision:field("revision"),brand_name:field("brand"),label_product:field("product"),weight_g:field("weight"),material:field("material"),ingredient_text:field("ingredients"),allergens:field("allergens"),nutrition:field("nutrition"),notes:field("notes")});break;
 case "label-review":result=await client.rpc("review_private_label_draft",{target:project,target_revision:field("revision"),outcome:field("outcome"),review_note:field("note")});break;
 case "select":case "close":result=await client.rpc("decide_manufacturing",{target:project,chosen:command==="select"?field("revision"):null});break;
 default:redirect(base+"?status=error");
 }
 redirect(base+"?project="+project+"&status="+(result.error?"error":"saved"));
}
