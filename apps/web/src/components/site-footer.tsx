import Link from "next/link";
import {BrandMark} from "./brand-mark";
import {InstallApp} from "./install-app";
export function SiteFooter({locale,capabilities=[]}:{locale:"en"|"hi";capabilities?:readonly string[]}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale;
 const allows=(...keys:string[])=>keys.some(k=>capabilities.includes(k));
 const links=[
  {path:"/shop",label:t("Food shop","खाद्य दुकान"),show:allows("b2c","d2c")},
  {path:"/catalog",label:t("Ingredients catalogue","सामग्री कैटलॉग"),show:allows("ingredient_rfq")},
  {path:"/harvest",label:t("Farm sourcing","कृषि सोर्सिंग"),show:allows("agriculture","trade")},
  {path:"/manufacturers",label:t("Manufacturers","निर्माता"),show:allows("contract","private_label")},
  {path:"/services?kind=laboratory",label:t("Food testing","खाद्य परीक्षण"),show:allows("laboratory")},
  {path:"/services?kind=packaging",label:t("Packaging","पैकेजिंग"),show:allows("packaging")},
  {path:"/learn",label:t("Knowledge centre","ज्ञान केंद्र"),show:true}
 ].filter(l=>l.show);
 return <footer className="site-footer editorial-footer"><div className="site-shell grid gap-6 py-8">
  <div className="footer-cta"><div><h2 className="text-xl font-bold">{t("Your next food business starts here","अपना खाद्य व्यवसाय यहाँ शुरू करें")}</h2><p className="footer-description text-sm">{t("Source, sell, manufacture and manage your operations.","सोर्सिंग, बिक्री, निर्माण और संचालन प्रबंधन।")}</p></div><Link href={root+"/account"} className="language-link">{t("Open workspace","कार्यक्षेत्र खोलें")} →</Link></div>
  <div className="footer-grid"><div><Link href={root} className="editorial-footer-brand"><span className="brand-mark"><BrandMark/></span><span>Aurevia Foods</span></Link><p className="mt-2 max-w-xs text-sm footer-description">{t("From farm sourcing and food commerce to manufacturing and quality services.","कृषि सोर्सिंग, खाद्य व्यापार, निर्माण और गुणवत्ता सेवाएँ।")}</p></div>
   <nav aria-label={t("Platform links","प्लेटफ़ॉर्म लिंक")} className="text-sm"><p className="font-semibold mb-2">{t("Explore","देखें")}</p>{links.map(l=><Link key={l.path} href={root+l.path}>{l.label}</Link>)}</nav>
   <nav aria-label={t("Account links","खाता लिंक")} className="text-sm"><p className="font-semibold mb-2">{t("Your business","आपका व्यवसाय")}</p><Link href={root+"/account"}>{t("Account and workspaces","खाता और कार्यक्षेत्र")}</Link>{allows("private_label")&&<Link href={root+"/label-studio"}>{t("Private label studio","प्राइवेट लेबल स्टूडियो")}</Link>}<Link href={root+"/processing-cost"}>{t("Business calculators","व्यवसाय कैलकुलेटर")}</Link><Link href={root}>{t("Home","होम")}</Link></nav>
  </div><InstallApp locale={locale}/>
  <p className="footer-bottom border-t pt-4 text-xs">Aurevia Foods · {t("India-first food industry platform","भारत-केंद्रित खाद्य उद्योग मंच")} <span className="footer-disclaimer">{t("Commercial terms and quality evidence must be confirmed with the relevant provider.","व्यावसायिक शर्तें और गुणवत्ता प्रमाण संबंधित सेवा प्रदाता से सुनिश्चित करें।")}</span></p>
 </div></footer>;
}
