import {randomUUID} from "node:crypto";
import {exportCopy} from "../locales/export";
import type {Locale} from "../locales/messages";
import {updateExport} from "../server/modules/trade/actions";
import {SubmitButton} from "./submit-button";
export type ExportQuote={enquiry_id:string;revision:number;currency:string;item_price_per_kg:number;quantity_kg:number;freight:number;insurance:number;other_charges:number;total:number;trade_term:string;named_place:string;hs_reference:string;payment_terms:string;valid_until:string};
export type ExportSelection={enquiry_id:string;revision:number};
export type ExportDocument={id:string;enquiry_id:string;document_kind:keyof typeof exportCopy.en.kinds;reference:string;issuer:string;issued_on:string};
const currencies=["INR","USD","EUR","GBP","AED"];
const terms=["EXW","FCA","CPT","CIP","DAP","DPU","DDP","FAS","FOB","CFR","CIF"];
export function ExportWorkspace({locale,enquiry,quotes,selection,documents,supplierEditor,buyerOwner,closed,today,deadline,failed}:{locale:Locale;enquiry:string;quotes:ExportQuote[];selection:ExportSelection|undefined;documents:ExportDocument[];supplierEditor:boolean;buyerOwner:boolean;closed:boolean;today:string;deadline:string;failed:boolean}){
 const c=exportCopy[locale],latest=quotes[0],action=updateExport.bind(null,locale);
 const field=<input type="hidden" name="enquiry" value={enquiry}/>;
 const money=(value:number,currency:string)=>new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{style:"currency",currency}).format(value);
 return <section id={"export-"+enquiry} className="grid gap-3 border-t border-[var(--border)] pt-4"><h4 className="font-semibold">{c.title}</h4><p className="text-sm">{c.notice}</p>
 {failed?<p role="alert">{c.error}</p>:<>
 {quotes.length===0&&<p>{c.none}</p>}
 {quotes.map(q=><details key={q.revision} open={q.revision===latest?.revision||q.revision===selection?.revision} className="rounded border border-[var(--border)] p-3"><summary className="font-medium">{c.revision} {q.revision} · {money(q.total,q.currency)} {selection?.revision===q.revision?"· "+c.selected:""}</summary><dl className="grid gap-2 pt-2 sm:grid-cols-2"><div><dt>{c.price}</dt><dd>{q.currency} {q.item_price_per_kg}/kg × {q.quantity_kg} kg</dd></div>{([["freight",q.freight],["insurance",q.insurance],["other",q.other_charges],["total",q.total]] as const).map(([key,value])=><div key={key}><dt>{c[key]}</dt><dd>{money(value,q.currency)}</dd></div>)}</dl><p>{q.trade_term} · {q.named_place} · HS {q.hs_reference}</p><p>{c.valid}: {q.valid_until}</p><p className="break-words">{q.payment_terms}</p></details>)}
 {!closed&&!selection&&supplierEditor&&today<=deadline&&<form action={action.bind(null,"quote")} className="grid gap-3 sm:grid-cols-2">{field}<input type="hidden" name="revision" value={latest?.revision??0}/>
 <label>{c.currency}<select name="currency" className="account-input" defaultValue={latest?.currency??"USD"}>{currencies.map(v=><option key={v}>{v}</option>)}</select></label><label>{c.price}<input name="price" className="account-input" type="number" min="0.0001" max="9999999999.9999" step="0.0001" defaultValue={latest?.item_price_per_kg} required/></label>
 {(["freight","insurance","other"] as const).map(key=><label key={key}>{c[key]}<input className="account-input" name={key} type="number" min="0" max="999999999999.99" step="0.01" defaultValue={key==="other"?latest?.other_charges??0:latest?.[key]??0} required/></label>)}
 <label>{c.term}<select className="account-input" name="term" defaultValue={latest?.trade_term??"FCA"}>{terms.map(t=><option key={t}>{t}</option>)}</select></label><label>{c.place}<input className="account-input" name="place" minLength={3} maxLength={150} defaultValue={latest?.named_place} required/></label><label>{c.hs}<input className="account-input" name="hs" inputMode="numeric" pattern="[0-9]{6}([0-9]{2})?" defaultValue={latest?.hs_reference} required/></label><label>{c.valid}<input className="account-input" type="date" name="valid" min={today} max={deadline} required/></label><label className="sm:col-span-2">{c.payment}<textarea className="account-input p-3" name="payment" minLength={5} maxLength={1000} defaultValue={latest?.payment_terms} required/></label><SubmitButton label={c.quote} waiting={c.wait}/></form>}
 {!closed&&!selection&&buyerOwner&&latest&&latest.valid_until>=today&&deadline>=today&&<form action={action.bind(null,"select")}>{field}<input type="hidden" name="revision" value={latest.revision}/><SubmitButton label={c.accept} waiting={c.wait}/></form>}
 {selection&&<><h5 className="font-semibold">{c.documents}</h5><p className="text-sm">{c.docNote}</p>{documents.map(d=><div key={d.id} className="rounded border border-[var(--border)] p-3 break-words">{c.kinds[d.document_kind]} · {d.reference} · {d.issuer} · {d.issued_on}</div>)}
 {supplierEditor&&<form action={action.bind(null,"document")} className="grid gap-3 sm:grid-cols-2">{field}<input type="hidden" name="key" value={randomUUID()}/><label>{c.kind}<select name="kind" className="account-input">{Object.entries(c.kinds).map(([key,value])=><option key={key} value={key}>{value}</option>)}</select></label><label>{c.reference}<input className="account-input" name="reference" minLength={3} maxLength={150} required/></label><label>{c.issuer}<input className="account-input" name="issuer" minLength={2} maxLength={150} required/></label><label>{c.date}<input className="account-input" name="date" type="date" max={today} required/></label><SubmitButton label={c.add} waiting={c.wait}/></form>}</>}
 </>}
 </section>;
}
