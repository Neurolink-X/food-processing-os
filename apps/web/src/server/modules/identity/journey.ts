import type {identityClient} from "./client";
import {safeQuoteReturn} from "../../../lib/quote-return";
type Client=NonNullable<Awaited<ReturnType<typeof identityClient>>>;
export async function accountJourney(client:Client,userId:string){
 const [members,access,review,mode,exports]=await Promise.all([
  client.from("organisation_memberships").select("organisation_id").eq("user_id",userId).limit(1),
  client.rpc("platform_access"),client.rpc("can_review_business_profiles"),client.rpc("can_manage_business_mode"),client.rpc("can_review_export_documents")
 ]);
 const privileged=Boolean((!access.error&&access.data&&Object.values(access.data).some(v=>v===true))||review.data===true||mode.data===true||exports.data===true);
 return {business:Boolean(members.data?.length)||privileged,uncertain:Boolean(members.error||access.error||review.error||mode.error||exports.error)};
}
export async function postAuthDestination(client:Client,locale:"en"|"hi",userId:string,next:unknown){
 const continuation=safeQuoteReturn(locale,next);
 if(continuation)return continuation;
 const state=await accountJourney(client,userId);
 return "/"+locale+(state.business||state.uncertain?"/account":"");
}
