import {randomUUID} from "node:crypto";
import type {Locale} from "../locales/messages";
import {shipmentCopy} from "../locales/shipment-observations";
import {changeFulfilment} from "../server/modules/procurement/fulfilment-actions";
import {SubmitButton} from "./submit-button";
const kinds=["in_transit","delay","out_for_delivery","temperature","exception"] as const;
export type ShipmentObservation={id:string;part_id?:string|null;event_type:typeof kinds[number];observed_at:string;location_note:string;evidence_reference:string;note:string;temperature_c:number|null};
export function ShipmentObservations({locale,request,order,observations,editable,failed,part}:{locale:Locale;request:string;order:string;observations:ShipmentObservation[];editable:boolean;failed:boolean;part?:string}){
 const c=shipmentCopy[locale],format=new Intl.DateTimeFormat(locale==="hi"?"hi-IN":"en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"});
 return <section className="grid gap-3 border-t border-[var(--border)] pt-4"><h3 className="font-semibold">{c.title}</h3><p className="text-sm">{c.notice} {c.limit}</p>
 {failed?<p role="alert">{c.error}</p>:<>{observations.length===0&&<p>{c.empty}</p>}
 {observations.map(o=><article className="grid gap-1 rounded border border-[var(--border)] p-3" key={o.id}><p className="font-semibold">{c[o.event_type]} · {format.format(new Date(o.observed_at))}</p><p className="break-words">{o.location_note}{o.temperature_c!==null&&" · "+o.temperature_c+" °C"}</p><p className="break-words">{o.note}</p><p className="break-all text-sm">{c.reference}: {o.evidence_reference}</p></article>)}
 {editable&&<form action={changeFulfilment.bind(null,locale,request,order,part?"observation-part":"observation")} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="key" value={randomUUID()}/>{part&&<input type="hidden" name="part" value={part}/> }<label>{c.type}<select name="kind" className="account-input">{kinds.map(k=><option key={k} value={k}>{c[k]}</option>)}</select></label><label>{c.date}<input type="datetime-local" name="observed" className="account-input" step="1" required/></label><label>{c.location}<input className="account-input" name="place" minLength={2} maxLength={200} required/></label><label>{c.reference}<input className="account-input" name="evidence" minLength={3} maxLength={150} required/></label><label>{c.temp}<input className="account-input" name="temperature" type="number" min="-100" max="100" step="0.01"/></label><label className="sm:col-span-2">{c.note}<textarea className="account-input p-3" name="note" minLength={5} maxLength={1000} required/></label><SubmitButton label={c.add} waiting={c.wait}/></form>}</>}
 </section>;
}
