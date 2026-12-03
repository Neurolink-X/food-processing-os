"use client";
import {useState} from "react";
import {checkoutCents,checkoutDecimal,toggleCheckoutQuote} from "../lib/checkout-math";
import type {Locale} from "../locales/messages";
import {checkoutCopy} from "../locales/checkout";
import {submitCheckout} from "../server/modules/procurement/checkout-actions";
import {SubmitButton} from "./submit-button";
export type CheckoutQuote={id:string;group_id:string|null;ingredient_name:string;supplier_name:string;quantity_kg:number;revision:number;amount:string;valid_through:string;terms:string};
export function CheckoutForm({locale,org,checkoutKey,quotes}:{locale:Locale;org:string;checkoutKey:string;quotes:CheckoutQuote[]}){
 const c=checkoutCopy[locale],[selected,setSelected]=useState<string[]>([]);
 const rows=quotes.filter(q=>selected.includes(q.id)),total=rows.reduce((sum,q)=>sum+(checkoutCents(q.amount)??0n),0n),valid=rows.length>0&&rows.length<=10&&rows.every(q=>checkoutCents(q.amount)!==null);
 const totalText=checkoutDecimal(total);
 function toggle(q:CheckoutQuote){setSelected(old=>toggleCheckoutQuote(old,q,quotes));}
 return <form className="negotiated-checkout" action={submitCheckout.bind(null,locale)}><input type="hidden" name="org" value={org}/><input type="hidden" name="key" value={checkoutKey}/><input type="hidden" name="total" value={totalText}/>
 <fieldset className="grid gap-3 checkout-options"><legend className="font-semibold">{c.select}</legend>{quotes.map(q=><label className="grid grid-cols-[auto_1fr] items-start gap-3 rounded border border-[var(--border)] p-3" key={q.id}><input className="mt-1" type="checkbox" name="quote" value={q.id+":"+q.revision} checked={selected.includes(q.id)} onChange={()=>toggle(q)}/><span className="grid gap-1"><strong>{q.ingredient_name} · {q.supplier_name}</strong><span>{q.quantity_kg} kg · ₹{q.amount} · {c.valid} {q.valid_through}</span><span className="break-words">{c.terms}: {q.terms}</span></span></label>)}</fieldset>
 <aside className="checkout-summary"><h2 className="font-semibold">{locale==="hi"?"खरीद सारांश":"Purchase summary"}</h2><p className="text-sm">{rows.length} / 10 {locale==="hi"?"चुने गए कोटेशन":"selected quotations"}</p><p className="font-semibold" aria-live="polite">{c.total}: ₹{totalText}</p><label className="flex items-start gap-2"><input type="checkbox" name="confirm" value="yes" required/>{c.confirm}</label>{valid&&<SubmitButton label={c.submit} waiting={c.wait}/>}</aside></form>;
}
