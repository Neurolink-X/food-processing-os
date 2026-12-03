import type {DirectOffer} from "../components/direct-checkout";
type Filter={term:string;channel:string;sort:string};
// Only the already-eligible current page. Do not imply a global result count or availability.
export function filterRetailPage(rows:DirectOffer[],{term,channel,sort}:Filter){
 const needle=term.trim().toLocaleLowerCase();
 const found=rows.filter(row=>(!channel||row.channel===channel)&&[row.name,row.supplier_name,row.city].some(value=>String(value??"").toLocaleLowerCase().includes(needle)));
 if(sort==="price_asc")found.sort((a,b)=>Number(a.pack_price)-Number(b.pack_price));
 if(sort==="price_desc")found.sort((a,b)=>Number(b.pack_price)-Number(a.pack_price));
 if(sort==="lead")found.sort((a,b)=>a.lead_days-b.lead_days);
 return found;
}
