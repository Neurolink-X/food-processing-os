"use client";
import {useRef,useState} from "react";
import type {Locale} from "../locales/messages";
import {labelStudioCopy} from "../locales/label-studio";

const palettes={
 green:{base:"#e6efdf",ink:"#183c2d",accent:"#54784e"},
 navy:{base:"#e5edf5",ink:"#152d4a",accent:"#426d96"},
 amber:{base:"#fff0cf",ink:"#552c16",accent:"#aa661e"},
} as const;
type Pack="pouch"|"box"|"jar";
type Palette=keyof typeof palettes;
const initial={brand:"",product:"",tagline:"",weight:"",pack:"pouch" as Pack,palette:"green" as Palette};
// Keep the draft in memory only; no supplier data, files or claims are submitted.
export function LabelStudio({locale}:{locale:Locale}){
 const c=labelStudioCopy[locale];
 const [guides,setGuides]=useState(false);
 const [history,setHistory]=useState({past:[] as (typeof initial)[],present:initial,future:[] as (typeof initial)[]});
 const draft=history.present,t=(en:string,hi:string)=>locale==="hi"?hi:en;
 function setDraft(update:typeof initial|((previous:typeof initial)=>typeof initial)){setHistory(h=>{const next=typeof update==="function"?update(h.present):update;return {...h,past:[...h.past.slice(-49),h.present],present:next,future:[]};});}
 function undo(){setHistory(h=>h.past.length?{past:h.past.slice(0,-1),present:h.past[h.past.length-1],future:[h.present,...h.future]}:h);}
 function redo(){setHistory(h=>h.future.length?{past:[...h.past,h.present],present:h.future[0],future:h.future.slice(1)}:h);}
 const svg=useRef<SVGSVGElement>(null);
 const colours=palettes[draft.palette];
 const fields=["brand","product","tagline","weight"] as const;
 const limits={brand:32,product:40,tagline:48,weight:24};
 const shapes:Record<Pack,string>={
  pouch:"M64 45 H296 L310 75 L300 365 Q180 392 60 365 L50 75 Z",
  box:"M55 42 H305 V378 H55 Z",
  jar:"M103 55 H257 V88 Q300 112 300 155 V344 Q300 378 265 378 H95 Q60 378 60 344 V155 Q60 112 103 88 Z",
 };
 function download(){
  if(!svg.current)return;
  const clone=svg.current.cloneNode(true) as SVGSVGElement;clone.querySelector("g[aria-hidden=true]")?.remove();
  const content=new XMLSerializer().serializeToString(clone);
  const url=URL.createObjectURL(new Blob([content],{type:"image/svg+xml;charset=utf-8"}));
  const anchor=document.createElement("a");
  anchor.href=url;anchor.download="private-label-concept.svg";
  document.body.appendChild(anchor);anchor.click();anchor.remove();
  // Revoke after the browser has started the local download.
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function line(value:string,placeholder:string,y:number,size:number,colour:string){
  const display=value.trim()||placeholder;
  return <text x="180" y={y} textAnchor="middle" fontSize={size} fill={colour}
   textLength={Array.from(display).length*size*0.62>210?210:undefined} lengthAdjust="spacingAndGlyphs">{display}</text>;
 }
 return <section className="studio-shell"><div className="studio-toolbar"><div><strong>{t("Packaging concept","पैकेजिंग अवधारणा")}</strong><span>{t("Local draft · not saved","स्थानीय ड्राफ्ट · सहेजा नहीं गया")}</span></div><div className="flex flex-wrap gap-2"><button className="language-link" type="button" disabled={!history.past.length} onClick={undo}>{t("Undo","पूर्ववत")}</button><button className="language-link" type="button" disabled={!history.future.length} onClick={redo}>{t("Redo","फिर करें")}</button><button className="language-link" type="button" onClick={()=>setDraft(initial)}>{c.reset}</button><button className="language-link home-primary" type="button" onClick={download}>{c.download}</button></div></div><div className="studio-layout">
  <div className="studio-panel studio-controls"><h2>{t("Artwork content","आर्टवर्क सामग्री")}</h2>
   {fields.map(field=><label className="grid gap-1" key={field}>{c[field]}<input className="account-input" value={draft[field]} maxLength={limits[field]} onChange={e=>setDraft(previous=>({...previous,[field]:e.target.value}))}/></label>)}
  </div><div className="studio-panel studio-properties"><h2>{t("Packaging properties","पैकेजिंग गुण")}</h2><label className="grid gap-1">{c.style}<select className="account-input" value={draft.pack} onChange={e=>{const pack=e.target.value as Pack;setDraft(previous=>({...previous,pack}));}}>{(["pouch","box","jar"] as const).map(pack=><option key={pack} value={pack}>{c[pack]}</option>)}</select></label>
   <label className="grid gap-1">{c.palette}<select className="account-input" value={draft.palette} onChange={e=>{const palette=e.target.value as Palette;setDraft(previous=>({...previous,palette}));}}>{(["green","navy","amber"] as const).map(palette=><option key={palette} value={palette}>{c[palette]}</option>)}</select></label>
  <label className="flex items-center gap-2"><input type="checkbox" checked={guides} onChange={e=>setGuides(e.target.checked)}/>{t("Show concept safe area","अवधारणा सुरक्षित क्षेत्र दिखाएँ")}</label><p className="text-xs text-[var(--muted)]">{t("Format and palette are conceptual, not verified dielines.","पैक और रंग केवल अवधारणा हैं, सत्यापित डाइलाइन नहीं।")}</p></div>
  <div className="studio-canvas"><h2 className="sr-only">{t("Design canvas","डिज़ाइन कैनवास")}</h2>
   <h2 className="text-xl font-semibold">{c.preview}</h2>
   <svg ref={svg} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 440" width="360" height="440" role="img" aria-label={c.preview} className="mx-auto h-auto w-full max-w-sm" fontFamily="Arial, sans-serif">
    <title>{c.preview}</title>
    <rect width="360" height="440" fill="#f2f2ee"/>
    <path d={shapes[draft.pack]} fill={colours.base} stroke={colours.ink} strokeWidth="2"/>
    {draft.pack==="jar"&&<rect x="103" y="55" width="154" height="34" rx="5" fill={colours.ink}/>}
    <rect x="82" y="120" width="196" height="7" rx="3" fill={colours.accent}/>
    {line(draft.brand,c.placeholderBrand,165,19,colours.ink)}
    {line(draft.product,c.placeholderProduct,213,28,colours.ink)}
    {line(draft.tagline,"",250,14,colours.ink)}
    {line(draft.weight,c.placeholderWeight,301,16,colours.ink)}
    <rect x="74" y="322" width="212" height="35" rx="4" fill={colours.ink}/>
    {line(c.draft,"",344,12,"#ffffff")}
   {guides&&<g aria-hidden="true" stroke="#52665a" fill="none" strokeDasharray="5 4" opacity=".8"><rect x="78" y="115" width="204" height="245" rx="4"/></g>}</svg>
  </div></div><p className="studio-warning">{c.warning}</p></section>;
}
