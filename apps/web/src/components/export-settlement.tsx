import {randomUUID} from "node:crypto";
import type {Locale} from "../locales/messages";
import {settlementCopy} from "../locales/export-settlement";
import {updateExport} from "../server/modules/trade/actions";
import {SubmitButton} from "./submit-button";
export type ExportPayment={id:string;enquiry_id:string;currency:string;amount:number;bank_reference:string;received_on:string;status:"reported"|"matched"|"rejected";decision_note:string|null};
export type ExportReview={document_id:string;revision:number;decision:"accepted"|"rejected"|"withdrawn";evidence_note:string;reviewed_at:string};
export function ExportSettlement({locale,enquiry,currency,payments,buyerEditor,supplierOwner,today,failed}:{locale:Locale;enquiry:string;currency:string;payments:ExportPayment[];buyerEditor:boolean;supplierOwner:boolean;today:string;failed:boolean}){
 const c=settlementCopy[locale],action=updateExport.bind(null,locale);
 return <section className="grid gap-3 border-t border-[var(--border)] pt-4"><h4 className="font-semibold">{c.title}</h4><p className="text-sm">{c.notice}</p>
 {failed?<p role="alert">{c.error}</p>:<>{payments.length===0&&<p>{c.empty}</p>}
 {payments.map(p=><article className="grid gap-2 rounded border border-[var(--border)] p-3" key={p.id}><p>{p.currency} {p.amount} · {c[p.status]} · {p.received_on}</p><p className="break-all">{c.reference}: {p.bank_reference}</p>{p.decision_note&&<p className="break-words">{p.decision_note}</p>}
 {supplierOwner&&p.status==="reported"&&<form className="grid gap-2" action={action.bind(null,"reconcile")}><input type="hidden" name="enquiry" value={enquiry}/><input type="hidden" name="payment_id" value={p.id}/><label>{c.outcome}<select name="outcome" className="account-input" required><option value="matched">{c.matched}</option><option value="rejected">{c.rejected}</option></select></label><label>{c.evidence}<textarea name="evidence" className="account-input p-3" minLength={10} maxLength={1000} required/></label><SubmitButton label={c.save} waiting={c.wait}/></form>}</article>)}
 {buyerEditor&&currency&&<form className="grid gap-3 sm:grid-cols-2" action={action.bind(null,"payment")}><input type="hidden" name="enquiry" value={enquiry}/><input type="hidden" name="key" value={randomUUID()}/><p>{currency}</p><label>{c.amount}<input className="account-input" name="amount" type="number" min="0.01" step="0.01" required/></label><label>{c.reference}<input className="account-input" name="reference" minLength={5} maxLength={150} required/></label><label>{c.date}<input className="account-input" type="date" name="date" max={today} required/></label><SubmitButton label={c.report} waiting={c.wait}/></form>}</>}
 </section>;
}
export function ExportReviewStatus({locale,reviews}:{locale:Locale;reviews:ExportReview[]}){
 const c=settlementCopy[locale],latest=reviews[0];
 return <details className="rounded border border-[var(--border)] p-2"><summary>{c.doc}: {latest?c[latest.decision]:c.pending}</summary>{reviews.map(r=><p key={r.revision} className="break-words text-sm">#{r.revision} · {c[r.decision]} · {r.reviewed_at.slice(0,10)} · {r.evidence_note}</p>)}</details>;
}
