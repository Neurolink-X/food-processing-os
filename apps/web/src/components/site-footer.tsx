import Link from "next/link";
import {BrandMark} from "./brand-mark";
import {InstallApp} from "./install-app";
export function SiteFooter({locale,capabilities=[]}:{locale:"en"|"hi";capabilities?:readonly string[]}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale;
 const allows=(...keys:string[])=>keys.some(k=>capabilities.includes(k));
 const rawWhatsApp=process.env.FOODZENO_PUBLIC_WHATSAPP?.trim();
 const whatsapp=rawWhatsApp&&/^[1-9]\d{7,14}$/.test(rawWhatsApp)?rawWhatsApp:undefined;
 const sections=[
  {title:t("Source & sell","सोर्सिंग और बिक्री"),items:[
   {path:"/shop",label:t("Food marketplace","खाद्य बाज़ार"),show:allows("b2c","d2c")},
   {path:"/ingredients",label:t("Ingredient sourcing","सामग्री सोर्सिंग"),show:allows("ingredient_rfq")},
   {path:"/catalog",label:t("Product catalogue","उत्पाद कैटलॉग"),show:allows("ingredient_rfq")},
   {path:"/harvest",label:t("Agricultural sourcing","कृषि सोर्सिंग"),show:allows("agriculture","trade")}]},
  {title:t("Make & develop","निर्माण और विकास"),items:[
   {path:"/manufacturers",label:t("Contract manufacturing","अनुबंध निर्माण"),show:allows("contract","private_label")},
   {path:"/label-studio",label:t("Private label studio","प्राइवेट लेबल स्टूडियो"),show:allows("private_label")},
   {path:"/services?kind=laboratory",label:t("Food testing","खाद्य परीक्षण"),show:allows("laboratory")},
   {path:"/services?kind=packaging",label:t("Packaging","पैकेजिंग"),show:allows("packaging")}]},
  {title:t("Resources","संसाधन"),items:[
   {path:"/quote",label:t("Find suppliers","सप्लायर खोजें"),show:allows("ingredient_rfq","contract","private_label","packaging","laboratory","agriculture","trade")},
   {path:"/learn",label:t("Knowledge centre","ज्ञान केंद्र"),show:true},
   {path:"/processing-cost",label:t("Cost calculators","लागत कैलकुलेटर"),show:true},
   {path:"/account",label:t("Business workspace","व्यवसाय कार्यक्षेत्र"),show:true},
   {path:"",label:t("Platform overview","प्लेटफ़ॉर्म परिचय"),show:true}]}
 ].map(s=>({...s,items:s.items.filter(i=>i.show)})).filter(s=>s.items.length);
 return <footer className="site-footer editorial-footer brand-footer"><div className="site-shell brand-footer-shell">
  <div className="brand-footer-grid">
   <div className="brand-footer-about"><Link href={root} className="editorial-footer-brand"><span className="brand-mark"><BrandMark/></span><span>FoodZeno</span></Link><p>{t("One connected platform for food sourcing, manufacturing, product development and commerce.","खाद्य सोर्सिंग, निर्माण, उत्पाद विकास और व्यापार के लिए एक मंच।")}</p>{whatsapp&&<a className="brand-footer-button fz-footer-whatsapp" href={"https://wa.me/"+whatsapp} rel="noreferrer">WhatsApp ↗</a>}</div>
   {sections.map(s=><nav key={s.title} aria-label={s.title}><h3>{s.title}</h3>{s.items.map(i=><Link key={i.path} href={root+i.path}>{i.label}</Link>)}</nav>)}
  </div>
  <div className="brand-footer-install"><InstallApp locale={locale}/></div>
  <div className="brand-footer-bottom"><p>© {new Date().getFullYear()} FoodZeno <span>· {t("Food industry platform","खाद्य उद्योग मंच")}</span></p><div className="brand-footer-languages"><Link href="/en" lang="en" hrefLang="en" aria-current={locale==="en"?"page":undefined}>English</Link><Link href="/hi" lang="hi" hrefLang="hi" aria-current={locale==="hi"?"page":undefined}>हिन्दी</Link></div></div>
  <p className="brand-footer-note">{t("Confirm commercial terms, supplier credentials and quality evidence with the relevant provider.","व्यावसायिक शर्तें, आपूर्तिकर्ता की योग्यता और गुणवत्ता प्रमाण संबंधित प्रदाता से सुनिश्चित करें।")}</p>
 </div></footer>;
}
