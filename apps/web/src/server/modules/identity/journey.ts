import {cache} from "react";
import {renderPlatformAccess,type identityClient} from "./client";
import {safeQuoteReturn} from "../../../lib/quote-return";
import {resolveWorkspace,landingPath} from "../../../lib/workspace-roles";
type Client=NonNullable<Awaited<ReturnType<typeof identityClient>>>;
export const accountJourney=cache(async(client:Client,userId:string)=>{
 const [members,access]=await Promise.all([
  client.from("organisation_memberships").select("organisation_id,role").eq("user_id",userId).order("created_at").limit(100),
  renderPlatformAccess(client)
 ]);
 const rows=members.data??[];
 const profile=rows.length?await client.from("organisation_business_profiles").select("organisation_id,business_type").in("organisation_id",rows.map(m=>m.organisation_id)):null;
 const kinds=new Map((profile?.data??[]).map(p=>[p.organisation_id,p.business_type]));
 return resolveWorkspace(rows.map(m=>({organisation_id:m.organisation_id,role:m.role,kind:kinds.get(m.organisation_id)??null})),!access.error&&access.data?access.data:{},Boolean(members.error||access.error||profile?.error||rows.length===100));
});
export async function postAuthDestination(client:Client,locale:"en"|"hi",userId:string,next:unknown){
 const state=await accountJourney(client,userId);
 const continuation=safeQuoteReturn(locale,next);
 if(continuation&&!state.admin)return continuation;
 return landingPath(locale,state);
}
