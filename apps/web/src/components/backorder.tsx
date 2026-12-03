
import {randomUUID} from "node:crypto";
import type {Locale} from "../locales/messages";
import {SubmitButton} from "./submit-button";
import {changeBackorder} from "../server/modules/procurement/backorder-actions";
export type Backorder={expected_by:string;reason:string;decision:"pending"|"approved"|"rejected";decision_note:string|null};
export type ReservationEvent={id:string;added_kg:number;created_at:string};
export function BackorderPanel({locale,request,order,record,events,quantity,reserved,neededBy,today,supplierEditor,buyerOwner,started,completed}:{locale:Locale;request:string;order:string;record:Backorder|null;events:ReservationEvent[];quantity:number;reserved:number;neededBy:string;today:string;supplierEditor:boolean;buyerOwner:boolean;started:boolean;completed:boolean}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,action=changeBackorder.bind(null,locale,request,order);
 const shortage=Math.max(0,Math.round(quantity*1000)-Math.round(reserved*1000))/1000,wait=t("Saving…","सहेज रहे हैं…");
 const states={pending:t("Awaiting buyer decision","खरीदार का निर्णय बाकी"),approved:t("Buyer accepted","खरीदार ने स्वीकार किया"),rejected:t("Buyer rejected","खरीदार ने अस्वीकार किया")};
 return <section className="grid gap-3 rounded-xl border border-[var(--border)] p-4" aria-labelledby="backorder-title">
  <h3 id="backorder-title" className="font-semibold">{t("Backorder and replenishment","बैकऑर्डर और स्टॉक पूर्ति")}</h3>
  <p className="text-sm">{t("An estimated delayed delivery is not a guarantee. Buyer approval enables partial stock reservation; dispatch still requires confirmed full payment and eligible stock.","अनुमानित देरी डिलीवरी की गारंटी नहीं है। खरीदार की स्वीकृति के बाद आंशिक स्टॉक आरक्षण संभव है। भेजने के लिए पूर्ण भुगतान की पुष्टि और योग्य स्टॉक आवश्यक हैं।")}</p>
  <div className="grid grid-cols-2 gap-3"><div><p>{t("Reserved (includes dispatched stock)","आरक्षित (भेजा गया स्टॉक सहित)")}</p><strong>{reserved.toFixed(3)} kg</strong></div><div><p>{t("Not yet reserved","अभी आरक्षित नहीं")}</p><strong>{shortage.toFixed(3)} kg</strong></div></div>
  {record?<><p>{states[record.decision]} · {record.expected_by}</p><p className="break-words">{record.reason}</p>{record.decision_note&&<p className="break-words">{record.decision_note}</p>}
   {record.decision==="pending"&&buyerOwner&&!started&&<div className="grid gap-3 sm:grid-cols-2">{(["approve","reject"] as const).map(command=><form key={command} className="grid gap-2" action={action.bind(null,command)}>
    <label>{command==="approve"?t("Acceptance reason","स्वीकृति कारण"):t("Rejection reason","अस्वीकृति कारण")}<textarea className="account-input" name="note" minLength={3} maxLength={500} required/></label>
    <SubmitButton label={command==="approve"?t("Accept estimated delivery","अनुमानित डिलीवरी स्वीकारें"):t("Reject backorder","बैकऑर्डर अस्वीकारें")} waiting={wait}/>
   </form>)}</div>}
   {record.decision==="approved"&&supplierEditor&&!completed&&shortage>0&&<form action={action.bind(null,"reserve")}><input type="hidden" name="key" value={randomUUID()}/><SubmitButton label={t("Reserve available eligible stock","उपलब्ध योग्य स्टॉक आरक्षित करें")} waiting={wait}/></form>}
  </>:!started&&supplierEditor&&shortage>0?<form className="grid gap-3" action={action.bind(null,"propose")}>
   <label>{t("Estimated final delivery date","अनुमानित अंतिम डिलीवरी तिथि")}<input className="account-input" name="estimated" type="date" min={neededBy>today?neededBy:today} required/></label>
   <label>{t("Reason for shortage","कमी का कारण")}<textarea className="account-input" name="note" minLength={5} maxLength={500} required/></label>
   <SubmitButton label={t("Propose backorder","बैकऑर्डर प्रस्ताव भेजें")} waiting={wait}/>
  </form>:<p>{t("No backorder proposal.","कोई बैकऑर्डर प्रस्ताव नहीं।")}</p>}
  {events.length>0&&<div><h4 className="font-semibold">{t("Recent stock allocation checks","हाल की स्टॉक जाँच")}</h4><ul className="grid gap-1 text-sm">{events.map(e=><li key={e.id}>{e.created_at.slice(0,10)} · +{e.added_kg.toFixed(3)} kg</li>)}</ul></div>}
 </section>;
}
