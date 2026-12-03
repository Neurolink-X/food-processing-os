"use client";
import {useState} from "react";
import type {Locale} from "../locales/messages";
import {checkoutCopy} from "../locales/checkout";
import {submitCheckout} from "../server/modules/procurement/checkout-actions";
import {SubmitButton} from "./submit-button";
export type CheckoutQuote={id:string;group_id:string|null;ingredient_name:string;supplier_name:string;quantity_kg:number;revision:number;amount:string;valid_through:string;terms:string};
function cents(value:string){const match=/^(\d{1,24})(?:\.(\d{1,2}))?$/.exec(value);return match?BigInt(match[1])*100n+BigInt((match[2]??"").padEnd(2,"0")):null;}
function decimal(value:bigint){return (value/100n).toString()+"."+(value%100n).toString().padStart(2,"0");}
export function CheckoutForm({locale,org,checkoutKey,quotes}:{locale:Locale;org:string;checkoutKey:string;quotes:CheckoutQuote[]}){
 const c=checkoutCopy[locale],[selected,setSelected]=useState<string[]>([]);
 const rows=quotes.filter(q=>selected.includes(q.id)),total=rows.reduce((sum,q)=>sum+(cents(q.amount)??0n),0n),valid=rows.length>0&&rows.length<=10&&rows.every(q=>cents(q.amount)!==null);
 const totalText=decimal(total);
 function toggle(q:CheckoutQuote){setSelected(old=>old.includes(q.id)?old.filter(id=>id!==q.id):old.length>=10?old:[...old.filter(id=>!q.group_id||quotes.find(x=>x.id===id)?.group_id!==q.group_id),q.id]);}
 return <form className="grid gap-3" action={submitCheckout.bind(null,locale)}><input type="hidden" name="org" value={org}/><input type="hidden" name="key" value={checkoutKey}/><input type="hidden" name="total" value={totalText}/>
 <fieldset className="grid gap-3"><legend className="font-semibold">{c.select}</legend>{quotes.map(q=><label className="grid grid-cols-[auto_1fr] items-start gap-3 rounded border border-[var(--border)] p-3" key={q.id}><input className="mt-1" type="checkbox" name="quote" value={q.id+":"+q.revision} checked={selected.includes(q.id)} onChange={()=>toggle(q)}/><span className="grid gap-1"><strong>{q.ingredient_name} · {q.supplier_name}</strong><span>{q.quantity_kg} kg · ₹{q.amount} · {c.valid} {q.valid_through}</span><span className="break-words">{c.terms}: {q.terms}</span></span></label>)}</fieldset>
 <p className="font-semibold" aria-live="polite">{c.total}: ₹{totalText}</p><label className="flex items-start gap-2"><input type="checkbox" name="confirm" value="yes" required/>{c.confirm}</label>{valid&&<SubmitButton label={c.submit} waiting={c.wait}/>}</form>;
}
