import {randomUUID} from "node:crypto";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {warehouseCopy} from "../../../../locales/warehouses";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";
import {updateWarehouse} from "../../../../server/modules/sourcing/warehouse-actions";
import {SubmitButton} from "../../../../components/submit-button";
export const dynamic="force-dynamic";
type Warehouse={id:string;organisation_id:string;name:string;address:string;closed_at:string|null};
type Receipt={pickup_id:string;buyer_id:string;warehouse_id:string;current_warehouse_id:string|null;lot_id:string|null;batch_reference:string;crop:string;quantity_kg:number;received_on:string;weighment_reference:string;receipt_reference:string;receipt_note:string;best_before:string};
type Enquiry={id:string;buyer_id:string;crop:string;harvest_pickups:{id:string;net_kg:number;weighment_reference:string;receipt_at:string}[]};
type Count={id:string;pickup_id:string;expected_kg:number;counted_kg:number;note:string;counted_at:string};
type Movement={id:string;pickup_id:string;from_warehouse_id:string;to_warehouse_id:string;quantity_kg:number;reference:string;note:string;moved_at:string};
type Listing={id:string;organisation_id:string;name:string};
export default async function Warehouses({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{status?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const root=`/${locale}`,copy=warehouseCopy[locale];
 const client=await identityClient();const session=client?await verifiedSession(client):undefined;if(!client||!session?.data.user?.email_confirmed_at)redirect(`${root}/auth/login`);
 const [members,warehouseResult,receiptResult,listingResult,movementResult,countResult]=await Promise.all([
  client.from("organisation_memberships").select("organisation_id,role,organisations(name)").eq("user_id",session.data.user.id),
  client.from("buyer_warehouses").select("id,organisation_id,name,address,closed_at").order("name").limit(100),
  client.from("harvest_warehouse_receipts").select("pickup_id,buyer_id,warehouse_id,current_warehouse_id,lot_id,batch_reference,crop,quantity_kg,received_on,weighment_reference,receipt_reference,receipt_note,best_before").order("created_at",{ascending:false}).limit(100),
  client.from("ingredient_listings").select("id,organisation_id,name").order("name").limit(200),
  client.from("harvest_warehouse_movements").select("id,pickup_id,from_warehouse_id,to_warehouse_id,quantity_kg,reference,note,moved_at").order("moved_at",{ascending:false}).limit(100),
  client.from("harvest_warehouse_counts").select("id,pickup_id,expected_kg,counted_kg,note,counted_at").order("sequence_no",{ascending:false}).limit(100)
 ]);
 const rows=members.data??[],orgs=rows.map(x=>x.organisation_id),editor=new Set(rows.filter(x=>["owner","manager"].includes(x.role)).map(x=>x.organisation_id));
 const requests=orgs.length?await client.from("harvest_enquiries").select("id,buyer_id,crop,harvest_pickups!inner(id,net_kg,weighment_reference,receipt_at)").in("buyer_id",orgs).eq("harvest_pickups.status","accepted").order("created_at",{ascending:false}).limit(100):null;
 const warehouses:Warehouse[]=warehouseResult.data??[],receipts:Receipt[]=receiptResult.data??[],listings:Listing[]=listingResult.data??[];
 const counts:Count[]=countResult.data??[];
 const movements:Movement[]=movementResult.data??[];
 const enquiries:Enquiry[]=requests?.data??[];
 const candidates=enquiries.flatMap(x=>x.harvest_pickups.map(p=>({...p,buyer_id:x.buyer_id,crop:x.crop})));
 // The visible receipt history is capped. Check every candidate's actual receipt separately.
 const candidateIds=[...new Set(candidates.map(p=>p.id))];
 const chunks=Array.from({length:Math.ceil(candidateIds.length/100)},(_,i)=>candidateIds.slice(i*100,(i+1)*100));
 const candidateChecks=await Promise.all(chunks.map(ids=>client.from("harvest_warehouse_receipts").select("pickup_id").in("pickup_id",ids)));
 const pendingCheckFailed=candidateChecks.some(result=>result.error);
 const seen=new Set(candidateChecks.flatMap(result=>(result.data??[]).map(row=>row.pickup_id)));
 const pending=pendingCheckFailed?[]:candidates.filter(p=>!seen.has(p.id));
 const action=updateWarehouse.bind(null,locale),{status}=await searchParams;
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const formatDate=(at:string)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(at));
 const orgName=(id:string)=>{const value=rows.find(x=>x.organisation_id===id)?.organisations;return (Array.isArray(value)?value[0]:value)?.name??id};
 const failed=members.error||warehouseResult.error||receiptResult.error||listingResult.error||movementResult.error||countResult.error||requests?.error||pendingCheckFailed;
 return <main className="mx-auto grid max-w-4xl gap-6 px-6 py-12">
  <nav className="flex flex-wrap gap-4"><Link className="underline" href={root+"/account"}>{copy.account}</Link><Link className="underline" href={root+"/account/sourcing"}>{copy.sourcing}</Link></nav>
  <header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"गोदाम संचालन":"Warehouse operations"}</p><h1 className="text-3xl font-semibold">{copy.title}</h1><p>{copy.help}</p></header>{!failed&&<div className="dashboard-metrics">{[[locale==="hi"?"दिख रहे सक्रिय गोदाम":"Active warehouses shown",warehouses.filter(w=>!w.closed_at).length],[copy.pending,pending.length],[copy.history,receipts.length]].map(([label,value])=><div className="metric-card" key={label}><p className="text-sm">{label}</p><p className="text-2xl font-semibold">{value}</p></div>)}</div>}<nav className="detail-nav" aria-label={locale==="hi"?"गोदाम नेविगेशन":"Warehouse navigation"}><a href="#warehouse-list">{copy.warehouse}</a><a href="#receiving">{copy.pending}</a><a href="#receipt-history">{copy.history}</a></nav>
  {status==="saved"&&<p role="status">{copy.saved}</p>}{status==="error"&&<p role="alert">{copy.error}</p>}{failed&&<p role="alert">{copy.load}</p>}
  <section id="warehouse-list" className="grid gap-4 rounded-lg border border-[var(--border)] p-4">
   <h2 className="text-xl font-semibold">{copy.warehouse}</h2>
   {!failed&&editor.size>0&&<form className="grid gap-3" action={action.bind(null,"add")}>
    <input type="hidden" name="warehouse" value={randomUUID()}/>
    <label>{copy.organisation}<select className="account-input" name="org" required>{[...editor].map(id=><option key={id} value={id}>{orgName(id)}</option>)}</select></label>
    <label>{copy.name}<input className="account-input" name="name" minLength={2} maxLength={120} required/></label>
    <label>{copy.address}<textarea className="account-input p-3" name="address" minLength={10} maxLength={500} required/></label><SubmitButton label={copy.add} waiting={copy.waiting}/>
   </form>}
   {warehouses.length?warehouses.map(w=><article key={w.id} className="grid gap-2 border-t border-[var(--border)] pt-3"><h3 className="font-semibold">{w.name} · {orgName(w.organisation_id)}{w.closed_at?" · "+copy.closed:""}</h3><p className="break-words">{w.address}</p>
    {!failed&&editor.has(w.organisation_id)&&!w.closed_at&&!receipts.some(r=>r.warehouse_id===w.id||r.current_warehouse_id===w.id)&&<form action={action.bind(null,"close")}><input type="hidden" name="org" value={w.organisation_id}/><input type="hidden" name="warehouse" value={w.id}/><SubmitButton label={copy.close} waiting={copy.waiting}/></form>}</article>):!failed&&<p>{copy.empty}</p>}
  </section>
  <section id="receiving" className="grid gap-4"><h2 className="text-xl font-semibold">{copy.pending}</h2><p className="text-sm">{copy.pendingScope}</p>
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
  <section id="receipt-history" className="grid gap-4"><h2 className="text-xl font-semibold">{copy.history}</h2><p className="text-sm">{copy.historyScope}</p>{receipts.map(r=>{const location=r.current_warehouse_id??r.warehouse_id,targets=warehouses.filter(w=>w.organisation_id===r.buyer_id&&!w.closed_at&&w.id!==location),matches=listings.filter(l=>l.organisation_id===r.buyer_id&&l.name.trim().toLowerCase()===r.crop.trim().toLowerCase());return <article key={r.pickup_id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4"><h3 className="font-semibold">{r.crop} · {r.batch_reference}</h3><p>{r.quantity_kg} kg · {copy.original}: {warehouses.find(w=>w.id===r.warehouse_id)?.name??r.warehouse_id} · {r.received_on}</p><p>{copy.current}: {warehouses.find(w=>w.id===location)?.name??location}</p><p>{r.weighment_reference} · {r.receipt_reference}</p><p className="break-words">{r.receipt_note}</p><p>{r.lot_id?copy.linked:copy.unlinked}</p>{r.lot_id&&<Link className="underline" href={root+"/account/supplier/"+r.buyer_id+"/stock"}>{copy.stock}</Link>}{!failed&&editor.has(r.buyer_id)&&!r.lot_id&&matches.length>0&&<form className="grid gap-3" action={action.bind(null,"link")}><input type="hidden" name="pickup" value={r.pickup_id}/><label>{copy.listing}<select className="account-input" name="listing" required>{matches.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label><label><input type="checkbox" name="confirmed" value="yes" required/> {copy.confirm}</label><SubmitButton label={copy.link} waiting={copy.waiting}/></form>}{!failed&&editor.has(r.buyer_id)&&targets.length>0&&<details><summary>{copy.move}</summary><p>{copy.moveHelp}</p><form className="grid gap-3" action={action.bind(null,"move")}><input type="hidden" name="pickup" value={r.pickup_id}/><input type="hidden" name="movement" value={randomUUID()}/><input type="hidden" name="source" value={location}/><label>{copy.destination}<select className="account-input" name="destination" required>{targets.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label><label>{copy.reference}<input className="account-input" name="reference" minLength={3} maxLength={120} required/></label><label>{copy.note}<textarea className="account-input p-3" name="note" minLength={3} maxLength={500} required/></label><label><input type="checkbox" name="confirmed" value="yes" required/> {copy.confirm}</label><SubmitButton label={copy.move} waiting={copy.waiting}/></form></details>}{!failed&&editor.has(r.buyer_id)&&<details><summary>{copy.count}</summary><p>{copy.countHelp}</p><form className="grid gap-3" action={action.bind(null,"count")}><input type="hidden" name="pickup" value={r.pickup_id}/><input type="hidden" name="count" value={randomUUID()}/><input type="hidden" name="source" value={location}/><label>{copy.actual}<input className="account-input" name="actual" type="number" min="0" max="999999999.999" step="0.001" required/></label><label>{copy.note}<textarea className="account-input p-3" name="note" minLength={3} maxLength={500} required/></label><SubmitButton label={copy.count} waiting={copy.waiting}/></form></details>}{counts.some(c=>c.pickup_id===r.pickup_id)&&<section><h4 className="font-semibold">{copy.counts}</h4>{counts.filter(c=>c.pickup_id===r.pickup_id).map(c=><p key={c.id}>{copy.expected}: {c.expected_kg} kg · {copy.actual}: {c.counted_kg} kg · {Number(c.expected_kg)===Number(c.counted_kg)?copy.matched:copy.discrepancy} · {formatDate(c.counted_at)} · {c.note}</p>)}</section>}{movements.some(m=>m.pickup_id===r.pickup_id)&&<section><h4 className="font-semibold">{copy.movements}</h4>{movements.filter(m=>m.pickup_id===r.pickup_id).map(m=><p key={m.id}>{warehouses.find(w=>w.id===m.from_warehouse_id)?.name??m.from_warehouse_id} → {warehouses.find(w=>w.id===m.to_warehouse_id)?.name??m.to_warehouse_id} · {m.quantity_kg} kg · {m.reference} · {formatDate(m.moved_at)} · {m.note}</p>)}</section>}</article>})}{!receipts.length&&!failed&&<p>{copy.noHistory}</p>}</section>
 </main>
}
