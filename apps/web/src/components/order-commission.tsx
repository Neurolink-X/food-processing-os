import type {Locale} from "../locales/messages";
import {commissionCopy} from "../locales/commission";
import {changeFulfilment} from "../server/modules/procurement/fulfilment-actions";
import {recordBilling} from "../server/modules/platform/billing-actions";
import {SubmitButton} from "./submit-button";
export type Commission={order_id:string;goods_inr:number;rate_percent:number;commission_inr:number;agreement_reference:string;accepted_at:string|null;accrued_at:string|null};
type Fee={id:string;code:string;amount:number;effective_on:string};
function Details({locale,record:r}:{locale:Locale;record:Commission}){
 const c=commissionCopy[locale];
 return <article className="grid gap-1 rounded border border-[var(--border)] p-3"><p className="break-all">{c.order}: {r.order_id}</p><p>{c.goods}: ₹{r.goods_inr}</p><p>{c.rate}: {r.rate_percent}%</p><p className="font-semibold">{c.amount}: ₹{r.commission_inr}</p><p className="break-words">{c.reference}: {r.agreement_reference}</p><p>{r.accrued_at?c.accrued:r.accepted_at?c.accepted:c.awaiting}</p></article>;
}
export function OrderCommission({locale,request,order,record,canAccept,failed}:{locale:Locale;request:string;order:string;record:Commission|null;canAccept:boolean;failed:boolean}){
 const c=commissionCopy[locale];return <section className="grid gap-3 border-t border-[var(--border)] pt-4"><h3 className="font-semibold">{c.title}</h3><p>{c.notice}</p>{failed?<p role="alert">{c.error}</p>:record?<><Details locale={locale} record={record}/>{canAccept&&!record.accepted_at&&<form action={changeFulfilment.bind(null,locale,request,order,"commission-accept")}><SubmitButton label={c.accept} waiting={c.wait}/></form>}</>:<p>{c.none}</p>}</section>;
}
export function CommissionAdmin({locale,records,fees,failed}:{locale:Locale;records:Commission[];fees:Fee[];failed:boolean}){
 const c=commissionCopy[locale];return <section className="grid gap-3"><h2 className="text-xl font-semibold">{c.title}</h2><p>{c.notice}</p>{failed&&<p role="alert">{c.error}</p>}{records.map(r=><Details key={r.order_id} locale={locale} record={r}/>)}{!failed&&fees.length>0&&<form action={recordBilling.bind(null,locale,"commission-assign")} className="grid gap-3 sm:grid-cols-2"><label>{c.order}<input className="account-input" name="order" minLength={36} maxLength={36} required/></label><label>{c.fee}<select className="account-input" name="fee">{fees.map(f=><option key={f.id} value={f.id}>{f.code} · {f.amount}% · {f.effective_on}</option>)}</select></label><label>{c.reference}<input className="account-input" name="agreement" minLength={5} maxLength={150} required/></label><SubmitButton label={c.assign} waiting={c.wait}/></form>}</section>;
}
