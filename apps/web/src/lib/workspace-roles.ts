export type Membership={organisation_id:string;role:string;kind:string|null};
export type Access=Record<string,unknown>;
export function resolveWorkspace(members:Membership[],access:Access,uncertain=false){
 const admin=Object.values(access).some(v=>v===true);
 const business=members.filter(m=>Boolean(m.kind)||m.role==="manager"||m.role==="member");
 return {admin,business:business.length>0,members:business,access,uncertain};
}
export function landingPath(locale:"en"|"hi",state:ReturnType<typeof resolveWorkspace>){
 const root="/"+locale;
 if(state.admin)return root+"/account/control";
 if(state.uncertain||state.members.length>1)return root+"/account";
 if(state.members.length===1)return root+"/account/dashboard/"+state.members[0].organisation_id;
 return root;
}
export function workspacePaths(state:ReturnType<typeof resolveWorkspace>){
 const paths=new Set<string>([""]);
 if(state.admin){
  paths.add("/control");
  for(const [cap,links] of Object.entries({mode:["/platform"],finance:["/billing"],business_review:["/reviews","/evidence","/master-catalog"],export_review:["/export-review"],dispute_review:["/disputes"]}))if(state.access[cap]===true)for(const p of links)paths.add(p);
 }
 for(const m of state.members){
  const manager=m.role==="owner"||m.role==="manager";
  paths.add("/rfqs");paths.add("/notifications");
  if(m.kind==="buyer"){paths.add("/checkout");paths.add("/warehouses");}
  if(m.kind==="supplier"||m.kind==="farmer_fpo"){paths.add("/sourcing");paths.add("/warehouses");}
  if(m.kind==="manufacturer"){paths.add("/manufacturing");paths.add("/warehouses");paths.add("/research");}
  if(m.kind==="service_provider")paths.add("/services");
  if(manager&&m.kind)paths.add("/analytics");
  if(m.role==="owner"&&m.kind)paths.add("/billing");
 }
 return Array.from(paths);
}
