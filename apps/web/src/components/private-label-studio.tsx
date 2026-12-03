import type {Locale} from "../locales/messages";
import {labelCopy} from "../locales/private-label";
import {updateManufacturing} from "../server/modules/manufacturing/actions";
import {SubmitButton} from "./submit-button";
export type LabelDraft={revision:number;brand:string;product_name:string;net_weight_g:number;pack_material:string;ingredients:string;allergen_note:string;nutrition_note:string;label_note:string};
export type LabelReview={revision:number;decision:"accepted_for_further_review"|"changes_requested";note:string};
export function PrivateLabelStudio({locale,project,product,drafts,reviews,buyerEditor,makerEditor,failed}:{locale:Locale;project:string;product:string;drafts:LabelDraft[];reviews:LabelReview[];buyerEditor:boolean;makerEditor:boolean;failed:boolean}){
 const c=labelCopy[locale],latest=drafts[0],action=updateManufacturing.bind(null,locale);
 const textFields=[["material","pack_material",200,3],["ingredients","ingredients",2000,3],["allergens","allergen_note",1000,3],["nutrition","nutrition_note",2000,3],["notes","label_note",2000,3]] as const;
 return <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{c.title}</h2><p>{c.notice}</p>
 {failed?<p role="alert">{c.error}</p>:<>
 {!latest&&<p>{c.none}</p>}
 {drafts.map(d=>{const review=reviews.find(r=>r.revision===d.revision);return <details key={d.revision} open={d.revision===latest?.revision} className="rounded border border-[var(--border)] p-3"><summary className="font-semibold">{c.revision} {d.revision} · {review?c[review.decision]:c.pending}</summary>
 <div className="mt-3 grid gap-4 sm:grid-cols-2"><div className="grid content-center gap-3 rounded-xl border border-[var(--border)] p-6 text-center"><p className="text-xs font-semibold tracking-wide">{c.draft}</p><p className="break-words text-xl font-bold">{d.brand}</p><p className="break-words text-2xl">{d.product_name}</p><p>{d.net_weight_g} g</p><p className="text-sm">{c.preview}</p></div><dl className="grid gap-2">{textFields.map(([key,field])=><div key={key}><dt className="font-medium">{c[key]}</dt><dd className="whitespace-pre-wrap break-words">{d[field]}</dd></div>)}</dl></div>
 {review&&<p className="mt-3 whitespace-pre-wrap break-words">{c.review}: {review.note}</p>}</details>})}
 {buyerEditor&&<form className="grid gap-3 sm:grid-cols-2" action={action.bind(null,"label-draft")}><input type="hidden" name="project" value={project}/><input type="hidden" name="revision" value={latest?.revision??0}/>
 <label>{c.brand}<input className="account-input" name="brand" minLength={2} maxLength={120} defaultValue={latest?.brand} required/></label><label>{c.product}<input className="account-input" name="product" minLength={2} maxLength={150} defaultValue={latest?.product_name??product} required/></label><label>{c.weight}<input className="account-input" type="number" name="weight" step="0.001" min="0.001" max="999999999.999" defaultValue={latest?.net_weight_g} required/></label>
 {textFields.map(([key,field,max,min])=><label className="sm:col-span-2" key={key}>{c[key]}<textarea className="account-input p-3" name={key} minLength={min} maxLength={max} defaultValue={latest?.[field]} required/></label>)}<SubmitButton label={c.save} waiting={c.wait}/></form>}
 {makerEditor&&latest&&!reviews.some(r=>r.revision===latest.revision)&&<form className="grid gap-3" action={action.bind(null,"label-review")}><input type="hidden" name="project" value={project}/><input type="hidden" name="revision" value={latest.revision}/><label>{c.decision}<select className="account-input" name="outcome"><option value="changes_requested">{c.changes_requested}</option><option value="accepted_for_further_review">{c.accepted_for_further_review}</option></select></label><label>{c.note}<textarea className="account-input p-3" name="note" minLength={5} maxLength={1000} required/></label><SubmitButton label={c.submit} waiting={c.wait}/></form>}
 </>}
 </section>;
}
