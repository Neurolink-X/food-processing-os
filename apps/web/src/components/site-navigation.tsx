
"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useState} from "react";
type Entry={href:string;label:string};
export function SiteNavigation({locale,entries,brand,account,language}:{locale:"en"|"hi";entries:Entry[];brand:string;account:string;language:string}){
 const pathname=usePathname(),[opened,setOpened]=useState(false);
 const t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const selected=(href:string)=>pathname===href.split("?")[0]&&!href.includes("?");
 const root="/"+locale;
 const canSearch=entries.some(e=>e.href===root+"/catalog");
 const accountLink={href:root+"/account",label:account};
 return <header className="site-header">
  <div className="site-shell site-header-row">
   <Link href={root} className="site-brand" onClick={()=>setOpened(false)}><span aria-hidden="true" className="brand-mark"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 26V13M16 18C8 18 5 12 5 6c7 0 11 4 11 12M16 14C16 8 21 5 27 5c0 6-4 9-11 9"/><path d="M7 27h18"/></svg></span><span className="site-brand-copy"><span>{brand}</span><small>{t("Farm to shelf","खेत से बाज़ार")}</small></span></Link>
   {canSearch&&<form className="global-search" role="search" action={root+"/catalog"} method="get"><input aria-label={t("Search ingredient catalogue","सामग्री कैटलॉग खोजें")} name="q" type="search" maxLength={120} placeholder={t("Search ingredients","सामग्री खोजें")}/><button type="submit" aria-label={t("Submit ingredient search","सामग्री खोज भेजें")}>⌕</button></form>}
   <div className="site-header-tools">
    <Link href={accountLink.href} className="site-account" onClick={()=>setOpened(false)} aria-current={pathname.startsWith(accountLink.href)?"page":undefined}>{account}</Link>
    <button className="site-menu-button" type="button" aria-expanded={opened} aria-controls="primary-navigation" onClick={()=>setOpened(v=>!v)}>{opened?t("Close","बंद करें"):t("Menu","मेनू")}<span aria-hidden="true">{opened?"×":"☰"}</span></button>
   </div>
   <nav id="primary-navigation" aria-label={t("Primary navigation","मुख्य नेविगेशन")} className={"site-navigation"+(opened?" is-open":"")} onKeyDown={event=>{if(event.key==="Escape"){setOpened(false);document.querySelector<HTMLButtonElement>(".site-menu-button")?.focus();}}}>
    <div className="site-navigation-links">{entries.map(e=><Link key={e.href} href={e.href} aria-current={selected(e.href)?"page":undefined} onClick={()=>setOpened(false)}>{e.label}</Link>)}</div>
    <div className="site-language" role="group" aria-label={language}>
     <Link href={"/en"+(pathname.slice(3)||"")} lang="en" hrefLang="en" aria-current={locale==="en"?"page":undefined} onClick={()=>setOpened(false)}>English</Link><Link href={"/hi"+(pathname.slice(3)||"")} lang="hi" hrefLang="hi" aria-current={locale==="hi"?"page":undefined} onClick={()=>setOpened(false)}>हिन्दी</Link>
    </div>
   </nav>
  </div>
 </header>;
}
