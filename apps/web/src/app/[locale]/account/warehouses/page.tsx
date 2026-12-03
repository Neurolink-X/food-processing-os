import {randomUUID} from "node:crypto";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {warehouseCopy} from "../../../../locales/warehouses";
import {identityClient} from "../../../../server/modules/identity/client";
import {updateWarehouse} from "../../../../server/modules/sourcing/warehouse-actions";
import {SubmitButton} from "../../../../components/submit-button";
export const dynamic="force-dynamic";
type Warehouse={id:string;organisation_id:string;name:string;address:string;closed_at:string|null};
type Receipt={pickup_id:string;buyer_id:string;warehouse_id:string;lot_id:string|null;batch_reference:string;crop:string;quantity_kg:number;received_on:string;weighment_reference:string;receipt_reference:string;receipt_note:string;best_before:string};
type Enquiry={id:string;buyer_id:string;crop:string;harvest_pickups:{id:string;net_kg:number;weighment_reference:string;receipt_at:string}[]};
type Listing={id:string;organisation_id:string;name:string};
export default async function Warehouses({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{status?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const root=`/${locale}`,copy=warehouseCopy[locale];
 const client=await identityClient();const session=await client?.auth.getUser();if(!client||!session?.data.user?.email_confirmed_at)redirect(`${root}/auth/login`);
 const [members,warehouseResult,receiptResult,listingResult]=await Promise.all([
  client.from("organisation_memberships").select("organisation_id,role,organisations(name)").eq("user_id",session.data.user.id),
  client.from("buyer_warehouses").select("id,organisation_id,name,address,closed_at").order("name").limit(100),
  client.from("harvest_warehouse_receipts").select("pickup_id,buyer_id,warehouse_id,lot_id,batch_reference,crop,quantity_kg,received_on,weighment_reference,receipt_reference,receipt_note,best_before").order("created_at",{ascending:false}).limit(100),
  client.from("ingredient_listings").select("id,organisation_id,name").order("name").limit(200)
 ]);
 const rows=members.data??[],orgs=rows.map(x=>x.organisation_id),editor=new Set(rows.filter(x=>["owner","manager"].includes(x.role)).map(x=>x.organisation_id));
 const requests=orgs.length?await client.from("harvest_enquiries").select("id,buyer_id,crop,harvest_pickups!inner(id,net_kg,weighment_reference,receipt_at)").in("buyer_id",orgs).eq("harvest_pickups.status","accepted").order("created_at",{ascending:false}).limit(100):null;
 const warehouses:Warehouse[]=warehouseResult.data??[],receipts:Receipt[]=receiptResult.data??[],listings:Listing[]=listingResult.data??[];
 const enquiries:Enquiry[]=requests?.data??[],seen=new Set(receipts.map(x=>x.pickup_id)),pending=enquiries.flatMap(x=>x.harvest_pickups.filter(p=>!seen.has(p.id)).map(p=>({...p,buyer_id:x.buyer_id,crop:x.crop})));
 const action=updateWarehouse.bind(null,locale),{status}=await searchParams;
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const formatDate=(at:string)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(at));
 const orgName=(id:string)=>{const value=rows.find(x=>x.organisation_id===id)?.organisations;return (Array.isArray(value)?value[0]:value)?.name??id};
 const failed=members.error||warehouseResult.error||receiptResult.error||listingResult.error||requests?.error;
 return <main className="mx-auto grid max-w-4xl gap-6 px-6 py-12">
  <nav className="flex flex-wrap gap-4"><Link className="underline" href={root+"/account"}>{copy.account}</Link><Link className="underline" href={root+"/account/sourcing"}>{copy.sourcing}</Link></nav>
  <h1 className="text-3xl font-semibold">{copy.title}</h1><p>{copy.help}</p>
  {status==="saved"&&<p role="status">{copy.saved}</p>}{status==="error"&&<p role="alert">{copy.error}</p>}{failed&&<p role="alert">{copy.load}</p>}
  <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4">
   <h2 className="text-xl font-semibold">{copy.warehouse}</h2>
   {!failed&&editor.size>0&&<form className="grid gap-3" action={action.bind(null,"add")}>
    <input type="hidden" name="warehouse" value={randomUUID()}/>
    <label>{copy.organisation}<select className="account-input" name="org" required>{[...editor].map(id=><option key={id} value={id}>{orgName(id)}</option>)}</select></label>
    <label>{copy.name}<input className="account-input" name="name" minLength={2} maxLength={120} required/></label>
    <label>{copy.address}<textarea className="account-input p-3" name="address" minLength={10} maxLength={500} required/></label><SubmitButton label={copy.add} waiting={copy.waiting}/>
   </form>}
   {warehouses.length?warehouses.map(w=><article key={w.id} className="grid gap-2 border-t border-[var(--border)] pt-3"><h3 className="font-semibold">{w.name} · {orgName(w.organisation_id)}{w.closed_at?" · "+copy.closed:""}</h3><p className="break-words">{w.address}</p>
    {!failed&&editor.has(w.organisation_id)&&!w.closed_at&&!receipts.some(r=>r.warehouse_id===w.id)&&<form action={action.bind(null,"close")}><input type="hidden" name="org" value={w.organisation_id}/><input type="hidden" name="warehouse" value={w.id}/><SubmitButton label={copy.close} waiting={copy.waiting}/></form>}</article>):!failed&&<p>{copy.empty}</p>}
  </section>
  <section className="grid gap-4"><h2 className="text-xl font-semibold">{copy.pending}</h2>
   {pending.map(p=>{const available=warehouses.filter(w=>w.organisation_id===p.buyer_id&&!w.closed_at),matches=listings.filter(l=>l.organisation_id===p.buyer_id&&l.name.trim().toLowerCase()===p.crop.trim().toLowerCase());return <article key={p.id} className="grid gap-3 rounded-lg border border-[var(--border)] p-4">
    <h3 className="font-semibold">{p.crop} · {orgName(p.buyer_id)}</h3><p>{copy.weight}: {p.net_kg} kg · {p.weighment_reference}</p><p>{copy.date}: {formatDate(p.receipt_at)}</p>
    {!failed&&editor.has(p.buyer_id)&&(available.length?<form className="grid gap-3" action={action.bind(null,"receive")}>
     <input type="hidden" name="pickup" value={p.id}/>
     <label>{copy.warehouse}<select className="account-input" name="warehouse" required>{available.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
     <label>{copy.listing}<select className="account-input" name="listing" defaultValue=""><option value="">{copy.unlinked}</option>{matches.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
     <label>{copy.batch}<input className="account-input" name="batch" minLength={2} maxLength={80} required/></label>
     <label>{copy.received}<input className="account-input" name="received" type="date" min={formatDate(p.receipt_at)} max={today} required/></label>
     <label>{copy.expiry}<input className="account-input" name="expiry" type="date" min={formatDate(p.receipt_at)} required/></label>
     <label>{copy.reference}<input className="account-input" name="reference" minLength={3} maxLength={120} required/></label>
     <label>{copy.note}<textarea className="account-input p-3" name="note" minLength={3} maxLength={500} required/></label><SubmitButton label={copy.receive} waiting={copy.waiting}/>
    </form>:<p>{copy.noWarehouse}</p>)}</article>})}
   {!pending.length&&!failed&&<p>{copy.none}</p>}
  </section>
  <section className="grid gap-4"><h2 className="text-xl font-semibold">{copy.history}</h2>{receipts.map(r=><article key={r.pickup_id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4"><h3 className="font-semibold">{r.crop} · {r.batch_reference}</h3><p>{r.quantity_kg} kg · {warehouses.find(w=>w.id===r.warehouse_id)?.name??r.warehouse_id} · {r.received_on}</p><p>{r.weighment_reference} · {r.receipt_reference}</p><p className="break-words">{r.receipt_note}</p><p>{r.lot_id?copy.linked:copy.unlinked}</p>{r.lot_id&&<Link className="underline" href={root+"/account/supplier/"+r.buyer_id+"/stock"}>{copy.stock}</Link>}</article>)}{!receipts.length&&!failed&&<p>{copy.noHistory}</p>}</section>
 </main>
}
