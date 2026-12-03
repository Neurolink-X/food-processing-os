"use client";
import {useState,type FormEvent} from "react";
import {calculateBusiness,calculators,type Calculator,type Metric} from "../lib/business-calculators";
import {businessCalculatorCopy} from "../locales/business-calculators";
import type {Locale} from "../locales/messages";
function CalculatorCard({kind,locale}:{kind:Calculator;locale:Locale}){
 const copy=businessCalculatorCopy[locale];
 const [result,setResult]=useState<Metric[]|null|undefined>(undefined);
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  setResult(calculateBusiness(kind,Object.fromEntries(calculators[kind].map(key=>[key,String(fields.get(key)??"")]))));
 }
 return <section className="grid gap-3 rounded-lg border border-[var(--border)] p-4">
  <h3 className="text-xl font-semibold">{copy.names[kind]}</h3><p className="text-sm">{copy.notes[kind]}</p>
  <form onSubmit={submit} onChange={()=>setResult(undefined)} className="grid gap-3 sm:grid-cols-2">
   {calculators[kind].map(key=><label className="grid gap-1" key={key}>{copy.fields[key]}<input className="account-input" type="number" name={key} min="0" max="999999999.99" step={key==="plannedUnits"||key==="days"?"1":"0.01"} required/></label>)}
   <button type="submit" className="language-link w-fit font-semibold">{copy.calculate}</button>
  </form>
  {result===null&&<p role="alert">{copy.invalid}</p>}
  {result&&<dl aria-live="polite" className="grid gap-3 sm:grid-cols-2">{result.map(row=><div key={row.key}><dt>{copy.metrics[row.key as keyof typeof copy.metrics]}</dt><dd className="font-semibold">{row.value===null?copy.unavailable:row.value+" "+copy.units[row.unit]}</dd></div>)}</dl>}
 </section>;
}
export function BusinessCalculators({locale}:{locale:Locale}){
 const copy=businessCalculatorCopy[locale];
 return <section className="mx-auto grid max-w-3xl gap-5 px-6 pb-12" aria-labelledby="business-calculators">
  <h2 className="text-2xl font-semibold" id="business-calculators">{copy.title}</h2><p>{copy.intro}</p>
  {(Object.keys(calculators) as Calculator[]).map(kind=><CalculatorCard key={kind} kind={kind} locale={locale}/>)}
 </section>;
}
