
import {randomUUID} from "node:crypto";
import type {Locale} from "../locales/messages";
import {SubmitButton} from "./submit-button";
import {requestRepeatQuote} from "../server/modules/procurement/reorder-actions";
export function RepeatOrder({locale,request,quantity,city,requirements,today}:{locale:Locale;request:string;quantity:number;city:string;requirements:string;today:string}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en;
 return <section className="grid gap-3 rounded-xl border border-[var(--border)] p-4" aria-labelledby="repeat-title">
  <h3 id="repeat-title" className="font-semibold">{t("Repeat procurement","दोबारा खरीद")}</h3>
  <p className="text-sm">{t("Request a fresh quotation from the previous supplier. Price, availability, certificates, budget and any required approvals are checked again. No order or payment is created yet.","पिछले आपूर्तिकर्ता से नया कोटेशन माँगें। मूल्य, उपलब्धता, प्रमाणपत्र, बजट और स्वीकृति दोबारा जाँचे जाएँगे। अभी ऑर्डर या भुगतान नहीं होगा।")}</p>
  <form action={requestRepeatQuote.bind(null,locale,request)} className="grid gap-3">
   <input type="hidden" name="key" value={randomUUID()}/>
   <label>{t("Quantity (kg)","मात्रा (kg)")}<input type="number" name="quantity" className="account-input" min="0.001" step="0.001" defaultValue={quantity} required/></label>
   <label>{t("Delivery city","डिलीवरी शहर")}<input name="city" className="account-input" defaultValue={city} required minLength={2} maxLength={120}/></label>
   <label>{t("New required delivery date","नई आवश्यक डिलीवरी तिथि")}<input name="needed" type="date" className="account-input" min={today} required/></label>
   <label>{t("Current requirements","वर्तमान आवश्यकताएँ")}<textarea name="details" className="account-input" defaultValue={requirements} required minLength={3} maxLength={1000}/></label>
   <SubmitButton label={t("Request fresh quotation","नया कोटेशन माँगें")} waiting={t("Submitting…","भेज रहे हैं…")}/>
  </form>
 </section>;
}
