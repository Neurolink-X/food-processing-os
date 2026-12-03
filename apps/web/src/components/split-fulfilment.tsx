import {ShipmentObservations,type ShipmentObservation} from "./shipment-observations";

import {randomUUID} from "node:crypto";
import type {Locale} from "../locales/messages";
import {SubmitButton} from "./submit-button";
import {changeFulfilment} from "../server/modules/procurement/fulfilment-actions";
export type ShipmentPart={id:string;quantity_kg:number;carrier:string;tracking_reference:string;dispatched_at:string;delivered_at:string|null;ingredient_shipment_part_lots:{lot_id:string;quantity_kg:number}[]};
export function SplitFulfilment({locale,request,order,totalKg,reservedKg,backorder=false,parts,allocations,canDispatch,canReceive,observations,observationsFailed,canObserve}:{locale:Locale;request:string;order:string;totalKg:number;reservedKg:number;backorder?:boolean;parts:ShipmentPart[];allocations:{lot_id:string;batch_reference:string}[];canDispatch:boolean;canReceive:boolean;observations:ShipmentObservation[];observationsFailed:boolean;canObserve:boolean}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const grams=(kg:number)=>Math.round(kg*1000);
 const sent=parts.reduce((sum,p)=>sum+grams(p.quantity_kg),0);
 const received=parts.reduce((sum,p)=>sum+(p.delivered_at?grams(p.quantity_kg):0),0);
 const outstanding=grams(totalKg)-sent;
 const available=Math.max(0,Math.min(outstanding,grams(reservedKg)-sent));
 const format=(g:number)=>(g/1000).toFixed(3)+" kg";
 const action=changeFulfilment.bind(null,locale,request,order);
 const waiting=t("Saving…","सहेज रहे हैं…");
 const date=new Intl.DateTimeFormat(locale==="hi"?"hi-IN":"en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"});
 return <section className="grid gap-3 rounded-xl border border-[var(--border)] p-4" aria-labelledby="split-heading">
  <h3 id="split-heading" className="font-semibold">{t("Multiple shipments","एक से अधिक शिपमेंट")}</h3>
  <p className="text-sm">{backorder?t("Buyer-approved backorder: only currently reserved, eligible stock may be dispatched; full payment must be confirmed.","स्वीकृत बैकऑर्डर: केवल आरक्षित योग्य स्टॉक भेजा जा सकता है; पूर्ण भुगतान की पुष्टि आवश्यक है।"):t("Split delivery requires confirmed payment and full reserved stock. Each shipment has its own tracking and batch allocation. Outstanding stock stays reserved, not a new backorder.","अलग-अलग डिलीवरी के लिए भुगतान की पुष्टि और पूरे स्टॉक का आरक्षण आवश्यक है। हर शिपमेंट की अलग ट्रैकिंग और बैच आवंटन है।")}</p>
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
   {[[t("Ordered","ऑर्डर"),grams(totalKg)],[t("Dispatched","भेजा गया"),sent],[t("Received","प्राप्त"),received],[t("Awaiting dispatch","शेष भेजना"),outstanding]].map(([label,quantity])=><div key={String(label)} className="rounded border border-[var(--border)] p-2"><p className="text-sm">{label}</p><p className="font-semibold tabular-nums">{format(Number(quantity))}</p></div>)}
  </div>
  {parts.length===0&&<p>{t("No split shipments yet. Record an individual shipment below when eligible.","अभी अलग शिपमेंट नहीं हैं। योग्य होने पर नीचे एक शिपमेंट दर्ज करें।")}</p>}
  {parts.map(part=><article className="grid gap-2 rounded border border-[var(--border)] p-3" key={part.id}>
   <p className="font-semibold">{format(grams(part.quantity_kg))} · {part.carrier}</p><p className="break-all">{part.tracking_reference} · {date.format(new Date(part.dispatched_at))}</p>
   <ul className="grid gap-1 text-sm">{part.ingredient_shipment_part_lots.map(l=><li key={l.lot_id}>{allocations.find(a=>a.lot_id===l.lot_id)?.batch_reference??l.lot_id} · {format(grams(l.quantity_kg))}</li>)}</ul>
   {part.delivered_at?<p>{t("Receipt confirmed","प्राप्ति की पुष्टि")} · {date.format(new Date(part.delivered_at))}</p>:canReceive?<form action={action.bind(null,"receive-part")}><input type="hidden" name="key" value={part.id}/><SubmitButton label={t("Confirm this shipment received","इस शिपमेंट की प्राप्ति की पुष्टि")} waiting={waiting}/></form>:<p>{t("Awaiting buyer receipt","खरीदार की पुष्टि बाकी")}</p>}
   <ShipmentObservations locale={locale} request={request} order={order} part={part.id} observations={observations.filter(o=>o.part_id===part.id)} editable={canObserve&&!part.delivered_at} failed={observationsFailed}/>
  </article>)}
  {canDispatch&&available>0&&<form action={action.bind(null,"dispatch-part")} className="grid gap-3">
   <input type="hidden" name="key" value={randomUUID()}/>
   <label>{t("Shipment quantity (kg)","शिपमेंट मात्रा (kg)")}<input className="account-input" name="amount" type="number" min="0.001" max={(available/1000).toFixed(3)} step="0.001" required/></label>
   <label>{t("Actual carrier","वास्तविक वाहक")}<input className="account-input" name="carrier" required minLength={2} maxLength={120}/></label>
   <label>{t("Tracking reference","ट्रैकिंग संदर्भ")}<input className="account-input" name="tracking" required minLength={3} maxLength={120}/></label>
   <SubmitButton label={t("Record individual dispatch","अलग शिपमेंट दर्ज करें")} waiting={waiting}/>
  </form>}
  {outstanding===0&&received===grams(totalKg)&&<p role="status">{t("Full order received.","पूरा ऑर्डर प्राप्त हुआ।")}</p>}
  {parts.length>0&&<p className="text-xs">{t("Recall notices remain conservative at order level. New shipment observations are recorded separately for each shipment. No live carrier tracking is implied.","रिकॉल सूचना पूरे ऑर्डर के लिए है। नए अवलोकन हर शिपमेंट के लिए अलग हैं। लाइव ट्रैकिंग का दावा नहीं है।")}</p>}
 </section>;
}
