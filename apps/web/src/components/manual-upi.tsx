import type {Locale} from "../locales/messages";
import {upiCopy} from "../locales/manual-upi";
import {SubmitButton} from "./submit-button";
import {changeFulfilment} from "../server/modules/procurement/fulfilment-actions";
import {recordBilling} from "../server/modules/platform/billing-actions";
export type UpiRecord={order_id:string;vpa:string;payee_name:string;decision:"pending"|"approved"|"rejected"|"revoked"};
export function ManualUpi({locale,request,order,record,supplierOwner,canPropose,failed}:{locale:Locale;request:string;order:string;record:UpiRecord|null;supplierOwner:boolean;canPropose:boolean;failed:boolean}){
 const c=upiCopy[locale];
 return <section className="grid gap-3 border-t border-[var(--border)] pt-4"><h3 className="font-semibold">{c.title}</h3><p className="text-sm">{c.notice}</p>
 {failed?<p role="alert">{c.error}</p>:record?.decision==="approved"?<div className="rounded border border-[var(--border)] p-3"><p>{c.approved}</p><p className="break-all font-mono text-lg">{record.vpa}</p><p className="break-words">{record.payee_name}</p></div>:<><p>{c.unavailable}</p>{supplierOwner&&record&&<p>{c[record.decision]}</p>}</>}
 {!failed&&supplierOwner&&canPropose&&!record&&<form className="grid gap-3" action={changeFulfilment.bind(null,locale,request,order,"upi")}><label>{c.vpa}<input className="account-input" name="upi" minLength={5} maxLength={151} required/></label><label>{c.name}<input className="account-input" name="payee" minLength={2} maxLength={150} required/></label><SubmitButton label={c.propose} waiting={c.wait}/></form>}</section>;
}
export function UpiReview({locale,records,failed}:{locale:Locale;records:UpiRecord[];failed:boolean}){
 const c=upiCopy[locale];
 return <section className="grid gap-3"><h2 className="text-xl font-semibold">{c.reviewTitle}</h2>{failed&&<p role="alert">{c.error}</p>}{records.map(r=><article key={r.order_id} className="grid gap-2 rounded border border-[var(--border)] p-3"><p className="break-all">{c.order}: {r.order_id}</p><p className="break-all">{r.vpa} · {r.payee_name}</p><p>{c[r.decision]}</p>{!failed&&(r.decision==="pending"||r.decision==="approved")&&<form className="grid gap-2" action={recordBilling.bind(null,locale,"upi-review")}><input type="hidden" name="order" value={r.order_id}/><label>{c.reviewTitle}<select className="account-input" name="outcome">{r.decision==="pending"?<><option value="approved">{c.approve}</option><option value="rejected">{c.reject}</option></>:<option value="revoked">{c.revoke}</option>}</select></label><label>{c.evidence}<textarea className="account-input p-3" name="evidence" minLength={5} maxLength={1000} required/></label><SubmitButton label={c.save} waiting={c.wait}/></form>}</article>)}</section>;
}
