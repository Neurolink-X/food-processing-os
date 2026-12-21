export type AdminView="overview"|"users"|"permissions"|"history";
export function adminView(requested:unknown,access:{directory?:boolean;root?:boolean},legacySearch=false):AdminView{
 if(requested==="users"&&access.directory)return "users";
 if((requested==="permissions"||requested==="history")&&access.root)return requested;
 if(!requested&&legacySearch&&access.directory)return "users";
 return "overview";
}
export function adminQueries(view:AdminView,access:{overview?:boolean;directory?:boolean;root?:boolean}){
 return {overview:view==="overview"&&access.overview===true,directory:view==="users"&&access.directory===true,permissions:view==="permissions"&&access.root===true,history:view==="history"&&access.root===true};
}
