"use client";
import Link from "next/link";
import {BrandMark} from "./brand-mark";
import {usePathname,useSearchParams} from "next/navigation";
import {Suspense,useEffect,useRef,useState,useSyncExternalStore} from "react";
type Entry={href:string;label:string};
type NavigationProps={locale:"en"|"hi";entries:Entry[];brand:string;account:string;language:string};
export function SiteNavigation(props:NavigationProps){return <Suspense fallback={<NavigationShell {...props} query="" ready={false}/>}><NavigationWithQuery {...props}/></Suspense>}
function NavigationWithQuery(props:NavigationProps){const query=useSearchParams();return <NavigationShell {...props} query={query.toString()} ready/>}
const subscribeHydration=()=>()=>{};
function NavigationShell({locale,entries,brand,account,language,query,ready}:NavigationProps&{query:string;ready:boolean}){
 const hydrated=useSyncExternalStore(subscribeHydration,()=>true,()=>false);
 const pathname=usePathname(),[openPath,setOpenPath]=useState<string|null>(null),menu=useRef<HTMLButtonElement>(null);
 const opened=openPath===pathname;
 const [signedIn,setSignedIn]=useState(false);
 const privatePath=pathname==="/"+locale+"/account"||pathname.startsWith("/"+locale+"/account/");
 useEffect(()=>{if(!hydrated||privatePath)return;let alive=true;let controller:AbortController|undefined;const refresh=()=>{controller?.abort();controller=new AbortController();fetch("/"+locale+"/auth/session",{credentials:"same-origin",cache:"no-store",signal:controller.signal}).then(r=>r.ok?r.json():null).then(result=>{if(alive&&result)setSignedIn(result.signedIn===true);}).catch(()=>{});};refresh();window.addEventListener("focus",refresh);window.addEventListener("pageshow",refresh);return()=>{alive=false;controller?.abort();window.removeEventListener("focus",refresh);window.removeEventListener("pageshow",refresh);};},[hydrated,locale,privatePath,pathname]);
 useEffect(()=>{if(!opened)return;const mq=window.matchMedia("(max-width: 1023px)");if(!mq.matches)return;const old=document.body.style.overflow;document.body.style.overflow="hidden";const content=document.getElementById("site-content"),footer=document.querySelector<HTMLElement>(".brand-footer");if(content)content.inert=true;if(footer)footer.inert=true;return()=>{document.body.style.overflow=old;if(content)content.inert=false;if(footer)footer.inert=false;};},[opened]);
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale;
 const accountLabel=(privatePath||signedIn)?t("My account","मेरा खाता"):account;
 const selected=(href:string)=>{const [path,qs]=href.split("?");if(pathname!==path&&!(path!==root&&pathname.startsWith(path+"/")))return false;return !qs||Array.from(new URLSearchParams(qs)).every(([k,v])=>new URLSearchParams(query).get(k)===v);};
 const languageHref=(target:"en"|"hi")=>{const path=pathname.slice(3)||"",safe=new URLSearchParams();if(["/ingredients","/catalog","/catalog/offer","/harvest","/services","/shop","/manufacturers","/quote"].includes(path)||/^\/(services|manufacturers)\/[\da-f-]{36}$/i.test(path)){const source=new URLSearchParams(query);for(const key of ["q","category","product","listing","view","sort","page","kind","master","low","price","moq","pack","attribute","min","max"])if(source.has(key))safe.set(key,source.get(key)!);}return "/"+target+path+(safe.size?"?"+safe:"");};
 const localSearch=["/catalog","/ingredients","/manufacturers","/harvest","/shop","/quote","/services"].some(p=>pathname===root+p||pathname.startsWith(root+p+"/"));
 const canSearch=entries.some(e=>e.href===root+"/catalog")&&!localSearch&&!pathname.startsWith(root+"/account")&&!pathname.startsWith(root+"/auth");
 const groups=[
  {name:t("Source & shop","सोर्सिंग और खरीद"),paths:["/shop","/ingredients","/catalog","/harvest"]},
  {name:t("Make & develop","निर्माण और विकास"),paths:["/manufacturers","/label-studio","/services"]},
  {name:t("Knowledge & tools","ज्ञान और उपकरण"),paths:["/learn","/processing-cost","/quote"]}
 ].map(g=>({...g,items:entries.filter(e=>g.paths.some(p=>e.href.split("?")[0]===root+p))})).filter(g=>g.items.length);
 const close=()=>setOpenPath(null);
 const quick=[{href:root+"/harvest",label:t("Farm sourcing","कृषि सोर्सिंग")},{href:root+"/shop",label:t("Shop food","खाद्य खरीदें")},{href:root+"/ingredients",label:t("Source products","सामग्री खरीदें")},{href:root+"/manufacturers",label:t("Find manufacturers","निर्माता खोजें")}].filter(q=>entries.some(e=>e.href===q.href));
 const desktopLinks=[...quick,{href:root+"/learn",label:t("Resources","संसाधन")}];
 return <header className="site-header intent-header fz-compact-header" onKeyDown={event=>{if(event.key==="Escape"&&opened){close();menu.current?.focus();}if(event.key==="Tab"&&opened&&window.matchMedia("(max-width: 1023px)").matches){const focusable=Array.from(event.currentTarget.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input:not(:disabled)")).filter(el=>el.getClientRects().length>0);const first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}}}>
  <div className="site-shell intent-header-row">
   <Link href={root} className="site-brand" onClick={close}><span aria-hidden="true" className="brand-mark"><BrandMark/></span><span className="site-brand-copy"><span>{brand}</span><small>{t("Food industry platform","खाद्य उद्योग मंच")}</small></span></Link>
   <nav className="brand-desktop-nav" aria-label={t("Main links","मुख्य लिंक")}><Link onClick={close} href={root} aria-current={selected(root)?"page":undefined}>{t("Home","होम")}</Link>{desktopLinks.map(e=><Link key={e.href} href={e.href} onClick={close} aria-current={selected(e.href)?"page":undefined}>{e.label}</Link>)}</nav>

   <div className="intent-tools"><Link className="brand-language-toggle" href={languageHref(locale==="hi"?"en":"hi")} onNavigate={e=>{e.preventDefault();window.location.assign(languageHref(locale==="hi"?"en":"hi"));}} lang={locale==="hi"?"en":"hi"} aria-label={locale==="hi"?"Switch to English":"हिन्दी में बदलें"}>{locale==="hi"?"EN":"हिं"}</Link>
    <Link href={root+"/account"} className="site-account" aria-label={accountLabel} onClick={close} aria-current={pathname.startsWith(root+"/account")?"page":undefined}><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg><span>{accountLabel}</span></Link>
    <button ref={menu} className="site-menu-button" type="button" disabled={!ready||!hydrated} aria-label={t("Menu","मेनू")} aria-expanded={opened} aria-controls="primary-navigation" onClick={()=>setOpenPath(opened?null:pathname)}><span className="brand-menu-label">{t("Menu","मेनू")}</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">{opened?<path d="m6 6 12 12M18 6 6 18"/>:<path d="M4 7h16M4 12h16M4 17h16"/>}</svg></button>
   </div>
   <nav id="primary-navigation" aria-label={t("Primary navigation","मुख्य नेविगेशन")} className="intent-menu" hidden={!opened}>
    {canSearch&&<form className="intent-search" role="search" action={root+"/catalog"} method="get"><input aria-label={t("Search ingredient catalogue","सामग्री कैटलॉग खोजें")} name="q" type="search" maxLength={120} placeholder={t("Search ingredients or categories","सामग्री या श्रेणी खोजें")}/><button type="submit" aria-label={t("Submit ingredient search","सामग्री खोज भेजें")}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></button></form>}
    <div className="intent-groups">{groups.map(g=><section key={g.name}><h2>{g.name}</h2>{g.items.map(e=><Link key={e.href} href={e.href} onClick={close} aria-current={selected(e.href)?"page":undefined}>{e.label}<span aria-hidden="true">→</span></Link>)}</section>)}</div>
    <div className="intent-menu-bottom"><Link href={root+"/account"} onClick={close}>{(privatePath||signedIn)?t("My account","मेरा खाता"):t("Sign in or create account","साइन इन करें या खाता बनाएँ")}</Link><div className="site-language" role="group" aria-label={language}><Link href={languageHref("en")} lang="en" hrefLang="en" aria-current={locale==="en"?"page":undefined} onNavigate={e=>{e.preventDefault();window.location.assign(languageHref("en"));}}>English</Link><Link href={languageHref("hi")} lang="hi" hrefLang="hi" aria-current={locale==="hi"?"page":undefined} onNavigate={e=>{e.preventDefault();window.location.assign(languageHref("hi"));}}>हिन्दी</Link></div></div>
   </nav>
  </div>
 </header>;
}
