"use client";
import {useEffect,useState,useSyncExternalStore} from "react";
interface InstallEvent extends Event {
 prompt():Promise<void>;
 userChoice:Promise<{outcome:"accepted"|"dismissed";platform:string}>;
}
type AppleNavigator=Navigator&{standalone?:boolean};
const modes=["(display-mode: standalone)","(display-mode: fullscreen)","(display-mode: minimal-ui)"];
const subscribeMode=(cb:()=>void)=>{const queries=modes.map(q=>window.matchMedia(q));queries.forEach(q=>q.addEventListener("change",cb));return()=>queries.forEach(q=>q.removeEventListener("change",cb));};
const standalone=()=>modes.some(q=>window.matchMedia(q).matches)||(navigator as AppleNavigator).standalone===true;
const appleDevice=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const noopSubscribe=()=>()=>{};
const serverFalse=()=>false;
export function InstallApp({locale}:{locale:"en"|"hi"}){
 const [event,setEvent]=useState<InstallEvent|null>(null);
 const ready=useSyncExternalStore(noopSubscribe,()=>true,serverFalse);
 const [confirmed,setConfirmed]=useState(false);
 const installed=useSyncExternalStore(subscribeMode,standalone,serverFalse)||confirmed;
 const apple=useSyncExternalStore(noopSubscribe,appleDevice,serverFalse);
 const [busy,setBusy]=useState(false);
 const [showHelp,setShowHelp]=useState(false);
 const t=(en:string,hi:string)=>locale==="hi"?hi:en;
 useEffect(()=>{
  const before=(raw:Event)=>{raw.preventDefault();setEvent(raw as InstallEvent);setConfirmed(false);};
  const done=()=>{setConfirmed(true);setEvent(null);setShowHelp(false);setBusy(false);};
  window.addEventListener("beforeinstallprompt",before);
  window.addEventListener("appinstalled",done);
  return()=>{window.removeEventListener("beforeinstallprompt",before);window.removeEventListener("appinstalled",done);};
 },[]);
 async function install(){
  if(!event||busy)return;
  setBusy(true);
  try{
   await event.prompt();
   const choice=await event.userChoice;
   // Acceptance is not itself installation confirmation; appinstalled is authoritative.
   if(choice.outcome==="dismissed")setShowHelp(false);
  }catch{setShowHelp(true);}
  finally{setEvent(null);setBusy(false);}
 }
 if(installed||(!event&&!apple&&!showHelp))return <span hidden data-install-ready={ready?"true":"false"}/>;
 return <section data-install-ready={ready?"true":"false"} aria-label={t("App installation","ऐप इंस्टॉलेशन")} className="grid gap-2 border-t border-[var(--border)] pt-4">
  <h2 className="font-semibold">{t("Install FoodZeno","FoodZeno इंस्टॉल करें")}</h2>
  <p className="text-sm text-[var(--muted)]">{t("Quick access from your home screen. No app store required.","होम स्क्रीन से सीधे खोलें। ऐप स्टोर आवश्यक नहीं।")}</p>
  {event?<button type="button" className="language-link w-fit font-semibold" disabled={busy} onClick={()=>void install()}>{busy?t("Opening…","खोल रहे हैं…"):t("Install app","ऐप इंस्टॉल करें")}</button>:apple?<button type="button" className="language-link w-fit" aria-expanded={showHelp} onClick={()=>setShowHelp(v=>!v)}>{t("Add to Home Screen","होम स्क्रीन पर जोड़ें")}</button>:null}
  {showHelp&&<p className="text-sm">{apple?t("In Safari, tap Share, then Add to Home Screen. Installed app windows hide this section.","Safari में Share, फिर Add to Home Screen चुनें। इंस्टॉल ऐप में यह सेक्शन नहीं दिखेगा।"):t("Open your browser menu and look for Install app, if supported.","ब्राउज़र मेनू में Install app विकल्प देखें, यदि उपलब्ध हो।")}</p>}
 </section>;
}
