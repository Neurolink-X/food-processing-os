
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
 const accountLink={href:root+"/account",label:account};
 return <header className="site-header">
  <div className="site-shell site-header-row">
   <Link href={root} className="site-brand" onClick={()=>setOpened(false)}><span aria-hidden="true" className="brand-mark">F</span><span>{brand}</span></Link>
   <div className="site-header-tools">
    <Link href={accountLink.href} className="site-account" onClick={()=>setOpened(false)} aria-current={pathname.startsWith(accountLink.href)?"page":undefined}>{account}</Link>
    <button className="site-menu-button" type="button" aria-expanded={opened} aria-controls="primary-navigation" onClick={()=>setOpened(v=>!v)}>{opened?t("Close","बंद करें"):t("Menu","मेनू")}<span aria-hidden="true">{opened?"×":"☰"}</span></button>
   </div>
   <nav id="primary-navigation" aria-label={t("Primary navigation","मुख्य नेविगेशन")} className={"site-navigation"+(opened?" is-open":"")} onKeyDown={event=>{if(event.key==="Escape"){setOpened(false);document.querySelector<HTMLButtonElement>(".site-menu-button")?.focus();}}}>
    <div className="site-navigation-links">{entries.map(e=><Link key={e.href} href={e.href} aria-current={selected(e.href)?"page":undefined} onClick={()=>setOpened(false)}>{e.label}</Link>)}</div>
    <div className="site-language" role="group" aria-label={language}>
     <Link href="/en" lang="en" hrefLang="en" aria-current={locale==="en"?"page":undefined} onClick={()=>setOpened(false)}>English</Link><Link href="/hi" lang="hi" hrefLang="hi" aria-current={locale==="hi"?"page":undefined} onClick={()=>setOpened(false)}>हिन्दी</Link>
    </div>
   </nav>
  </div>
 </header>;
}
