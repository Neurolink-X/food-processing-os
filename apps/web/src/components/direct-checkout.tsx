"use client";
import {useState} from "react";
import {directTotal} from "../lib/direct-money";
import {checkoutDirect} from "../server/modules/procurement/direct-actions";
import {SubmitButton} from "./submit-button";
export type DirectOffer={id:string;channel:string;pack_kg:number;unit_price:string;tax_per_pack:string;freight:string;city:string;lead_days:number;terms:string;revision:number;name:string;supplier_name:string;pack_price:string};
export function DirectCheckout({locale,offer,buyers,requestKey}:{locale:"en"|"hi";offer:DirectOffer;buyers:{id:string;name:string}[];requestKey:string}){
 const [count,setCount]=useState("1"),t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const n=Number(count),valid=Number.isInteger(n)&&n>=1&&n<=100,total=valid?directTotal(String(offer.pack_kg),offer.unit_price,offer.tax_per_pack,offer.freight,n):"";
 return <form action={checkoutDirect.bind(null,locale)} className="grid gap-3"><input type="hidden" name="offer" value={offer.id}/><input type="hidden" name="revision" value={offer.revision}/><input type="hidden" name="key" value={requestKey}/><input type="hidden" name="total" value={total}/>
 <label>{t("Buying account","खरीद खाता")}<select className="account-input" name="buyer" required>{buyers.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
 <label>{t("Number of packs","पैक संख्या")}<input name="count" type="number" className="account-input" min={1} max={100} step={1} value={count} onChange={e=>setCount(e.target.value)} required/></label>
 <section className="checkout-summary" aria-live="polite"><h3>{t("Order summary","ऑर्डर सारांश")}</h3><dl><div><dt>{t("Pack price","पैक मूल्य")}</dt><dd>₹{offer.pack_price}</dd></div><div><dt>{t("Tax per pack","प्रति पैक कर")}</dt><dd>₹{offer.tax_per_pack}</dd></div><div><dt>{t("Delivery charge","डिलीवरी शुल्क")}</dt><dd>₹{offer.freight}</dd></div><div><dt>{t("Quantity","मात्रा")}</dt><dd>{valid?n:"—"}</dd></div><div className="checkout-total"><dt>{t("Total including declared tax and delivery","घोषित कर और डिलीवरी सहित कुल")}</dt><dd>{valid?"₹"+total:"—"}</dd></div></dl></section>
 <label className="flex gap-2"><input type="checkbox" required/>{t("I accept the offer terms and understand payment is a separate manual step.","मैं ऑफर की शर्तें और अलग मैनुअल भुगतान प्रक्रिया स्वीकार करता हूँ।")}</label>
 {valid&&<SubmitButton label={t("Place fixed-price order","निश्चित मूल्य ऑर्डर करें")} waiting={t("Reserving stock…","स्टॉक आरक्षित हो रहा है…")}/>}</form>;
}
