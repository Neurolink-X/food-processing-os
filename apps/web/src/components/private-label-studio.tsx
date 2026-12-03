import type {Locale} from "../locales/messages";
import {labelCopy} from "../locales/private-label";
import {updateManufacturing} from "../server/modules/manufacturing/actions";
import {SubmitButton} from "./submit-button";
import {LabelPanelPreview} from "./label-panel-preview";
export type LabelDraft={revision:number;brand:string;product_name:string;net_weight_g:number;pack_material:string;ingredients:string;allergen_note:string;nutrition_note:string;label_note:string};
export type LabelReview={revision:number;decision:"accepted_for_further_review"|"changes_requested";note:string};
export function PrivateLabelStudio({locale,project,product,drafts,reviews,buyerEditor,makerEditor,failed}:{locale:Locale;project:string;product:string;drafts:LabelDraft[];reviews:LabelReview[];buyerEditor:boolean;makerEditor:boolean;failed:boolean}){
 const c=labelCopy[locale],latest=drafts[0],action=updateManufacturing.bind(null,locale);
 const textFields=[["material","pack_material",200,3],["ingredients","ingredients",2000,3],["allergens","allergen_note",1000,3],["nutrition","nutrition_note",2000,3],["notes","label_note",2000,3]] as const;
 return <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4"><header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"परियोजना से जुड़ा आर्टवर्क":"Project-linked artwork"}</p><h2 className="text-xl font-semibold">{c.title}</h2><p>{c.notice}</p></header>
 {failed?<p role="alert">{c.error}</p>:<>
 {!latest&&<p>{c.none}</p>}
 {latest&&<div className="project-facts"><div><small>{c.revision}</small><strong>{latest.revision}</strong></div><div><small>{locale==="hi"?"दिख रहे संस्करण":"Versions shown"}</small><strong>{drafts.length}</strong></div><div><small>{c.review}</small><strong>{reviews.find(r=>r.revision===latest.revision)?c[reviews.find(r=>r.revision===latest.revision)!.decision]:c.pending}</strong></div></div>}{drafts.map(d=>{const review=reviews.find(r=>r.revision===d.revision);return <details key={d.revision} open={d.revision===latest?.revision} className="rounded border border-[var(--border)] p-3"><summary className="font-semibold">{c.revision} {d.revision} · {review?c[review.decision]:c.pending}</summary>
 <LabelPanelPreview locale={locale} draft={d} allowArtwork={buyerEditor&&d.revision===latest?.revision}/>
 {review&&<p className="mt-3 whitespace-pre-wrap break-words">{c.review}: {review.note}</p>}</details>})}
 {buyerEditor&&<form className="grid gap-3 sm:grid-cols-2" action={action.bind(null,"label-draft")}><input type="hidden" name="project" value={project}/><input type="hidden" name="revision" value={latest?.revision??0}/>
 <label>{c.brand}<input className="account-input" name="brand" minLength={2} maxLength={120} defaultValue={latest?.brand} required/></label><label>{c.product}<input className="account-input" name="product" minLength={2} maxLength={150} defaultValue={latest?.product_name??product} required/></label><label>{c.weight}<input className="account-input" type="number" name="weight" step="0.001" min="0.001" max="999999999.999" defaultValue={latest?.net_weight_g} required/></label>
 {textFields.map(([key,field,max,min])=><label className="sm:col-span-2" key={key}>{c[key]}<textarea className="account-input p-3" name={key} minLength={min} maxLength={max} defaultValue={latest?.[field]} required/></label>)}<SubmitButton label={c.save} waiting={c.wait}/></form>}
 {makerEditor&&latest&&!reviews.some(r=>r.revision===latest.revision)&&<form className="grid gap-3" action={action.bind(null,"label-review")}><input type="hidden" name="project" value={project}/><input type="hidden" name="revision" value={latest.revision}/><label>{c.decision}<select className="account-input" name="outcome"><option value="changes_requested">{c.changes_requested}</option><option value="accepted_for_further_review">{c.accepted_for_further_review}</option></select></label><label>{c.note}<textarea className="account-input p-3" name="note" minLength={5} maxLength={1000} required/></label><SubmitButton label={c.submit} waiting={c.wait}/></form>}
 </>}
 </section>;
}
