"use client";
import Image from "next/image";
import {useEffect,useRef,useState} from "react";
import type {Locale} from "../locales/messages";
import {labelCopy} from "../locales/private-label";
import {isDraftArtwork,MAX_ARTWORK_BYTES} from "../lib/draft-artwork";
type Draft={brand:string;product_name:string;net_weight_g:number;pack_material:string;ingredients:string;allergen_note:string;nutrition_note:string;label_note:string};
export function LabelPanelPreview({locale,draft,allowArtwork}:{locale:Locale;draft:Draft;allowArtwork:boolean}){
 const c=labelCopy[locale], [url,setUrl]=useState<string|null>(null),[error,setError]=useState(false);
 const sequence=useRef(0),input=useRef<HTMLInputElement>(null);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 async function choose(file:File|undefined){
  const request=++sequence.current;setError(false);setUrl(null);
  if(!file)return;
  try{
   if(file.size>MAX_ARTWORK_BYTES)throw new Error("size");
   const header=new Uint8Array(await file.slice(0,8).arrayBuffer());
   if(!isDraftArtwork(file.type,file.size,header))throw new Error("format");
   if(request!==sequence.current)return;
   setUrl(URL.createObjectURL(file));
  }catch{if(request===sequence.current)setError(true)}
 }
 function clear(){sequence.current++;setUrl(null);setError(false);if(input.current)input.current.value=""}
 const fields=[["material",draft.pack_material],["ingredients",draft.ingredients],["allergens",draft.allergen_note],["nutrition",draft.nutrition_note],["notes",draft.label_note]] as const;
 return <div className="mt-3 grid gap-4">
  <div className="grid gap-3 sm:grid-cols-2">
   <section className="grid content-start gap-3 rounded-xl border border-[var(--border)] p-4 text-center">
    <h4 className="font-semibold">{c.frontPanel}</h4><p className="text-xs font-semibold">{c.draft}</p>
    {url&&<Image src={url} alt={c.artwork} width={320} height={180} unoptimized className="mx-auto h-40 w-full object-contain" onError={()=>{setUrl(null);setError(true)}}/>}
    <p className="break-words text-xl font-bold">{draft.brand}</p><p className="break-words text-2xl">{draft.product_name}</p><p>{draft.net_weight_g} g</p>
   </section>
   <section className="grid content-start gap-3 rounded-xl border border-[var(--border)] p-4"><h4 className="font-semibold">{c.backPanel}</h4><p className="text-xs font-semibold">{c.draft}</p>
    <dl className="grid gap-2">{fields.map(([key,value])=><div key={key}><dt className="font-medium">{c[key]}</dt><dd className="whitespace-pre-wrap break-words">{value}</dd></div>)}</dl>
   </section>
  </div>
  {allowArtwork&&<div className="grid gap-2"><label>{c.artwork}<input ref={input} type="file" className="account-input" accept="image/png,image/jpeg" onChange={e=>void choose(e.target.files?.[0])}/></label><p className="text-sm">{c.artworkNotice}</p>{error&&<p role="alert">{c.artworkError}</p>}{url&&<button type="button" className="language-link w-fit" onClick={clear}>{c.artworkClear}</button>}</div>}
 </div>;
}
