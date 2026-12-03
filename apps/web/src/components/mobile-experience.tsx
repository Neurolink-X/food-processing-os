"use client";
import { useEffect, useSyncExternalStore } from "react";
function subscribe(cb:()=>void) {
  window.addEventListener("online",cb);
  window.addEventListener("offline",cb);
  return ()=>{window.removeEventListener("online",cb);window.removeEventListener("offline",cb);};
}
const getSnapshot=()=>navigator.onLine;
const serverSnapshot=()=>true;
export function MobileExperience({locale}:{locale:"en"|"hi"}) {
  const online=useSyncExternalStore(subscribe,getSnapshot,serverSnapshot);
  useEffect(()=>{
    if(process.env.NODE_ENV!=="production"||!window.isSecureContext||!("serviceWorker" in navigator))return;
    let cancelled=false;
    const register=()=>{if(!cancelled)void navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(()=>{/* Online browsing remains usable. */});};
    if(document.readyState==="complete")register();
    else window.addEventListener("load",register,{once:true});
    return ()=>{cancelled=true;window.removeEventListener("load",register);};
  },[]);
  return <>{!online&&<p role="status" className="mx-auto max-w-5xl border-b border-[var(--border)] px-6 py-2 text-sm">{locale==="hi"?"आप ऑफलाइन हैं। भुगतान, स्टॉक या ऑर्डर की पुष्टि के लिए इंटरनेट ज़रूरी है।":"You are offline. Payments, stock and orders require server confirmation."}</p>}</>;
}

