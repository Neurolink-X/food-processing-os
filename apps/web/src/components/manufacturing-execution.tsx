import {executionCopy} from "../locales/manufacturing-execution";
import type {Locale} from "../locales/messages";
import {updateManufacturing} from "../server/modules/manufacturing/actions";
import {SubmitButton} from "./submit-button";
export type Agreement={revision:number;reference:string;terms:string;buyer_confirmed_at:string;maker_confirmed_at:string|null};
export type Schedule={bom_revision:number;output_listing:string;planned_date:string;output_lot_id:string|null;actual_output_kg:number|null;actual_batch:string|null;completed_at:string|null};
type Listing={id:string;name:string};
export type InputLot={id:string;listing_id:string;batch_reference:string;quantity_kg:number;best_before:string};
export function ManufacturingExecution({locale,project,product,quantity,today,needed,buyerOwner,makerOwner,makerEditor,agreement,schedule,bomRevision,listings,lots,failed}:{locale:Locale;project:string;product:string;quantity:number;today:string;needed:string;buyerOwner:boolean;makerOwner:boolean;makerEditor:boolean;agreement:Agreement|null;schedule:Schedule|null;bomRevision:number|undefined;listings:Listing[];lots:InputLot[];failed:boolean}){
 const c=executionCopy[locale],action=updateManufacturing.bind(null,locale),matches=listings.filter(item=>item.name.trim().toLowerCase()===product.trim().toLowerCase());
 const field=<input type="hidden" name="project" value={project}/>;
 const attest=<label className="flex items-start gap-2"><input type="checkbox" name="confirm" value="yes" required/>{c.attest}</label>;
 return <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4">
 <h2 className="text-xl font-semibold">{c.agreement}</h2><p>{c.external}</p>
 {failed?<p role="alert">{c.error}</p>:<>
 {agreement&&<div className="grid gap-2 rounded border border-[var(--border)] p-3"><p>{c.reference}: {agreement.reference}</p><p className="break-words whitespace-pre-wrap">{agreement.terms}</p><p>{agreement.maker_confirmed_at?c.confirmed:c.awaiting} · {c.plan} {agreement.revision}</p></div>}
 {buyerOwner&&!agreement?.maker_confirmed_at&&<form action={action.bind(null,"agreement")} className="grid gap-3">{field}<input type="hidden" name="revision" value={agreement?.revision??0}/><label>{c.reference}<input className="account-input" name="reference" minLength={3} maxLength={120} defaultValue={agreement?.reference} required/></label><label>{c.terms}<textarea className="account-input p-3" name="terms" minLength={10} maxLength={2000} defaultValue={agreement?.terms} required/></label>{attest}<SubmitButton label={c.record} waiting={c.wait}/></form>}
 {makerOwner&&agreement&&!agreement.maker_confirmed_at&&<form action={action.bind(null,"confirm-agreement")} className="grid gap-3">{field}<input type="hidden" name="revision" value={agreement.revision}/>{attest}<SubmitButton label={c.confirm} waiting={c.wait}/></form>}
 {makerEditor&&agreement?.maker_confirmed_at&&<><h2 className="text-xl font-semibold">{c.schedule}</h2><p>{c.scheduleHelp}</p>
 {schedule?<p>{c.plan} {schedule.bom_revision} · {c.date}: {schedule.planned_date}</p>:bomRevision&&matches.length>0&&today<=needed?<form action={action.bind(null,"schedule")} className="grid gap-3">{field}<input type="hidden" name="revision" value={bomRevision}/><p>{c.plan}: {bomRevision}</p><label>{c.output}<select className="account-input" name="listing" required>{matches.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>{c.date}<input className="account-input" name="date" type="date" min={today} max={needed} required/></label><SubmitButton label={c.save} waiting={c.wait}/></form>:<p>{c.empty}</p>}
 {schedule?.output_lot_id?<div><p className="font-semibold">{c.done}</p><p>{schedule.actual_batch} · {schedule.actual_output_kg} kg</p></div>:schedule&&schedule.planned_date<=today&&<><h3 className="font-semibold">{c.complete}</h3><p>{c.runHelp}</p>{lots.length?<form action={action.bind(null,"complete-run")} className="grid gap-3">{field}
 <label>{c.batch}<input className="account-input" name="batch" minLength={2} maxLength={80} required/></label>
 <label>{c.weight}<input className="account-input" type="number" name="quantity" min="0.001" max={quantity} step="0.001" required/></label>
 <label>{c.expiry}<input className="account-input" type="date" name="expiry" min={today} required/></label>
 {Array.from({length:12},(_,i)=><fieldset key={i} className="grid gap-2 sm:grid-cols-2"><legend>{c.lot} {i+1}</legend><label>{c.lot}<select name={"lot"+i} className="account-input" required={i===0}><option value="">{c.skip}</option>{lots.map(lot=><option key={lot.id} value={lot.id}>{listings.find(item=>item.id===lot.listing_id)?.name??lot.listing_id} · {lot.batch_reference} · {lot.quantity_kg} kg · {lot.best_before}</option>)}</select></label><label>{c.input}<input className="account-input" name={"kg"+i} type="number" step="0.001" min="0.001" max="999999999.999" required={i===0}/></label></fieldset>)}
 <label>{c.note}<textarea className="account-input p-3" name="note" minLength={3} maxLength={500} required/></label><SubmitButton label={c.complete} waiting={c.wait}/></form>:<p>{c.empty}</p>}</>}
 </>}
 </>}
 </section>;
}
