
import Link from "next/link";
import {randomUUID} from "node:crypto";
import {SubmitButton} from "./submit-button";
import type {Locale} from "../locales/messages";
import {changeSchedule} from "../server/modules/procurement/schedule-actions";
export type Schedule={id:string;quantity_kg:number;delivery_city:string;interval_days:number;lead_days:number;next_on:string;enabled:boolean;source_order_id:string;automatic_actor:string|null;last_automatic_attempt:string|null;last_automatic_error:string|null};
export type ScheduleSource={id:string;ingredient_name:string;supplier_name:string;quantity_kg:number};
export type Occurrence={schedule_id:string;scheduled_on:string;rfq_id:string};
export function ProcurementSchedules({locale,org,owner,today,schedules,sources,occurrences}:{locale:Locale;org:string;owner:boolean;today:string;schedules:Schedule[];sources:ScheduleSource[];occurrences:Occurrence[]}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const action=changeSchedule.bind(null,locale,org),wait=t("Saving…","सहेज रहे हैं…");
 return <section className="grid gap-3 rounded-xl border border-[var(--border)] p-4" aria-labelledby="schedule-title">
  <h2 id="schedule-title" className="text-xl font-semibold">{t("Recurring procurement schedules","नियमित खरीद योजना")}</h2>
  <p>{t("Save recurring purchase requirements and generate a fresh RFQ when due. Run due cycles manually, or explicitly opt in to the database worker (requires operator activation). No automatic orders, payments or stock commitments.","नियमित खरीद आवश्यकताएँ सहेजें और नियत समय पर नया RFQ बनाएँ। चक्र स्वयं चलाएँ या डेटाबेस वर्कर के लिए अनुमति दें (संचालक द्वारा सक्रिय करना आवश्यक है)। स्वचालित ऑर्डर, भुगतान या स्टॉक प्रतिबद्धता नहीं होगी।")}</p>
  {owner&&sources.length>0&&<form action={action.bind(null,"create")} className="grid gap-3">
   <input type="hidden" name="key" value={randomUUID()}/>
   <label>{t("Previous purchase order","पिछला खरीद ऑर्डर")}<select className="account-input" name="source" required defaultValue=""><option value="" disabled>{t("Select an order","ऑर्डर चुनें")}</option>{sources.map(s=><option key={s.id} value={s.id}>{s.ingredient_name} · {s.supplier_name} · {s.quantity_kg} kg</option>)}</select></label>
   <div className="grid gap-3 sm:grid-cols-2">
    <label>{t("Quantity (kg)","मात्रा (kg)")}<input className="account-input" name="quantity" type="number" min="0.001" step="0.001" required/></label>
    <label>{t("Frequency (days)","अंतराल (दिन)")}<input className="account-input" name="frequency" type="number" min={7} max={180} defaultValue={30} required/></label>
    <label>{t("Delivery lead time (days)","डिलीवरी हेतु दिन")}<input className="account-input" name="lead" type="number" min={1} max={90} defaultValue={7} required/></label>
    <label>{t("First request date","पहले अनुरोध की तिथि")}<input className="account-input" name="first" type="date" min={today} defaultValue={today} required/></label>
   </div><SubmitButton label={t("Create recurring schedule","नियमित योजना बनाएँ")} waiting={wait}/>
  </form>}
  {owner&&sources.length===0&&<p>{t("An issued purchase order is needed to create a schedule.","योजना के लिए जारी खरीद ऑर्डर आवश्यक है।")}</p>}
  {schedules.length===0&&<p>{t("No recurring schedules yet.","अभी कोई नियमित योजना नहीं है।")}</p>}
  {schedules.map(s=><article key={s.id} className="grid gap-2 rounded border border-[var(--border)] p-3">
   <h3 className="font-semibold">{sources.find(x=>x.id===s.source_order_id)?.ingredient_name??s.source_order_id} · {s.quantity_kg} kg</h3>
   <p>{s.delivery_city} · {t("Every","हर")} {s.interval_days} {t("days","दिन")} · {t("Lead time","समय")} {s.lead_days} {t("days","दिन")}</p>
   <p>{s.enabled?t("Active","सक्रिय"):t("Paused","रुका हुआ")} · {t("Next due","अगली तिथि")} {s.next_on}</p>
   {s.enabled&&s.next_on<=today&&<form action={action.bind(null,"run")}><input type="hidden" name="key" value={s.id}/><input type="hidden" name="due" value={s.next_on}/><SubmitButton label={t("Generate due RFQ","नियत RFQ बनाएँ")} waiting={wait}/></form>}
   <p>{s.automatic_actor?t("Automatic execution consent recorded; operator activation required.","स्वचालित निष्पादन की सहमति दर्ज; संचालक सक्रियण आवश्यक।"):t("Manual execution only.","केवल मैनुअल निष्पादन।")}</p>
   {s.last_automatic_attempt&&<p className="text-sm">{t("Last automatic attempt","अंतिम स्वचालित प्रयास")} · {s.last_automatic_attempt.slice(0,10)}{s.last_automatic_error&&" · "+t("Blocked","अवरुद्ध")+" ("+s.last_automatic_error+")"}</p>}
   {owner&&<form action={action.bind(null,s.automatic_actor?"auto-off":"auto-on")}><input type="hidden" name="key" value={s.id}/><SubmitButton label={s.automatic_actor?t("Withdraw automatic consent","स्वचालित सहमति वापस लें"):t("Allow automatic due RFQs","स्वचालित RFQ की अनुमति दें")} waiting={wait}/></form>}
   {owner&&<form action={action.bind(null,s.enabled?"pause":"resume")}><input type="hidden" name="key" value={s.id}/><SubmitButton label={s.enabled?t("Pause","रोकें"):t("Resume","फिर शुरू करें")} waiting={wait}/></form>}
   {occurrences.filter(o=>o.schedule_id===s.id).map(o=><Link className="underline" key={o.rfq_id} href={"/"+locale+"/account/rfqs?request="+o.rfq_id}>{t("RFQ created for","RFQ तिथि")} {o.scheduled_on}</Link>)}
  </article>)}
  <p className="text-sm">{t("Missed cycles produce one current RFQ, not a backlog of duplicate requests. New quotes and purchase approvals follow the normal workflow.","छूटे चक्रों से एक वर्तमान RFQ बनता है, पुराने अनुरोधों की भीड़ नहीं। नए कोटेशन और स्वीकृतियाँ सामान्य प्रक्रिया से होंगी।")}</p>
 </section>;
}
