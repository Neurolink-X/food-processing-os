
import Link from "next/link";
import {InstallApp} from "./install-app";
export function SiteFooter({locale}:{locale:"en"|"hi"}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const root="/"+locale;
 return <footer className="border-t border-[var(--border)] mt-10"><div className="mx-auto max-w-5xl px-4 py-7 sm:px-6 grid gap-5">
  <div className="grid gap-5 sm:grid-cols-3">
   <div><p className="font-bold">Food Processing OS</p><p className="mt-1 text-sm text-[var(--muted)]">{t("Food sourcing, procurement and manufacturing.","खाद्य सोर्सिंग, खरीद और उत्पादन।")}</p></div>
   <nav aria-label={t("Platform links","प्लेटफ़ॉर्म लिंक")} className="grid gap-1 text-sm"><p className="font-semibold">{t("Explore","देखें")}</p><Link className="py-2 underline" href={root+"/learn"}>{t("Knowledge centre","ज्ञान केंद्र")}</Link><Link className="py-2 underline" href={root}>{t("Home","होम")}</Link></nav>
   <nav aria-label={t("Account links","खाता लिंक")} className="grid gap-1 text-sm"><p className="font-semibold">{t("Your business","आपका व्यवसाय")}</p><Link className="py-2 underline" href={root+"/account"}>{t("Account and workspaces","खाता और कार्यक्षेत्र")}</Link></nav>
  </div>
  <InstallApp locale={locale}/>
 </div></footer>;
}
