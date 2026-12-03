"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useRef,useState} from "react";
type Entry={href:string;label:string};
export function SiteNavigation({locale,entries,brand,account,language}:{locale:"en"|"hi";entries:Entry[];brand:string;account:string;language:string}){
 const pathname=usePathname(),[opened,setOpened]=useState(false),menu=useRef<HTMLButtonElement>(null);
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale;
 const selected=(href:string)=>pathname===href.split("?")[0]&&!href.includes("?");
 const localSearch=["/catalog","/ingredients","/manufacturers","/harvest","/shop"].some(p=>pathname===root+p||pathname.startsWith(root+p+"/"));
 const canSearch=entries.some(e=>e.href===root+"/catalog")&&!localSearch&&!pathname.startsWith(root+"/account")&&!pathname.startsWith(root+"/auth");
 const groups=[
  {name:t("Source & shop","सोर्सिंग और खरीद"),paths:["/shop","/ingredients","/catalog","/harvest"]},
  {name:t("Make & develop","निर्माण और विकास"),paths:["/manufacturers","/label-studio","/services"]},
  {name:t("Knowledge & tools","ज्ञान और उपकरण"),paths:["/learn","/processing-cost"]}
 ].map(g=>({...g,items:entries.filter(e=>g.paths.some(p=>e.href.split("?")[0]===root+p))})).filter(g=>g.items.length);
 const close=()=>setOpened(false);
 const quick=[{href:root+"/shop",label:t("Shop food","खाद्य खरीदें")},{href:root+"/ingredients",label:t("Source products","सामग्री खरीदें")},{href:root+"/manufacturers",label:t("Find manufacturers","निर्माता खोजें")}].filter(q=>entries.some(e=>e.href===q.href));
 return <header className="site-header intent-header" onKeyDown={event=>{if(event.key==="Escape"&&opened){close();menu.current?.focus();}}}>
  <div className="site-shell intent-header-row">
   <Link href={root} className="site-brand" onClick={close}><span aria-hidden="true" className="brand-mark"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 26V13M16 18C8 18 5 12 5 6c7 0 11 4 11 12M16 14C16 8 21 5 27 5c0 6-4 9-11 9"/><path d="M7 27h18"/></svg></span><span className="site-brand-copy"><span>{brand}</span><small>{t("Source · Make · Grow","सोर्स · निर्माण · विकास")}</small></span></Link>
   {canSearch&&<form className="intent-search" role="search" action={root+"/catalog"} method="get"><input aria-label={t("Search ingredient catalogue","सामग्री कैटलॉग खोजें")} name="q" type="search" maxLength={120} placeholder={t("Search ingredients or categories","सामग्री या श्रेणी खोजें")}/><button type="submit" aria-label={t("Submit ingredient search","सामग्री खोज भेजें")}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></button></form>}
   <div className="intent-tools">
    <Link href={root+"/account"} className="site-account" onClick={close} aria-current={pathname.startsWith(root+"/account")?"page":undefined}>{account}</Link>
    <button ref={menu} className="site-menu-button" type="button" aria-expanded={opened} aria-controls="primary-navigation" onClick={()=>setOpened(v=>!v)}>{opened?t("Close","बंद करें"):t("Menu","मेनू")}<span aria-hidden="true">{opened?"×":"☰"}</span></button>
   </div>
   {!opened&&quick.length>0&&<nav className="intent-quick" aria-label={t("Quick actions","त्वरित कार्य")}>{quick.map(e=><Link key={e.href} href={e.href} aria-current={selected(e.href)?"page":undefined}>{e.label}</Link>)}</nav>}
   <nav id="primary-navigation" aria-label={t("Primary navigation","मुख्य नेविगेशन")} className="intent-menu" hidden={!opened}>
    <div className="intent-groups">{groups.map(g=><section key={g.name}><h2>{g.name}</h2>{g.items.map(e=><Link key={e.href} href={e.href} aria-current={selected(e.href)?"page":undefined} onClick={close}>{e.label}<span aria-hidden="true">→</span></Link>)}</section>)}</div>
    <div className="intent-menu-bottom"><Link href={root+"/account"} onClick={close}>{t("Business workspace","व्यवसाय कार्यक्षेत्र")}</Link><div className="site-language" role="group" aria-label={language}><Link href={"/en"+(pathname.slice(3)||"")} lang="en" hrefLang="en" aria-current={locale==="en"?"page":undefined} onClick={close}>English</Link><Link href={"/hi"+(pathname.slice(3)||"")} lang="hi" hrefLang="hi" aria-current={locale==="hi"?"page":undefined} onClick={close}>हिन्दी</Link></div></div>
   </nav>
  </div>
 </header>;
}
