import Link from "next/link";
import {IndustryVisual,type IndustryVisualName} from "./industry-visual";
import {JourneyIcon} from "./foodzeno-journey";
import {Fraunces,Inter} from "next/font/google";

const heading=Fraunces({subsets:["latin"],display:"swap",variable:"--fz-serif",weight:["600","700"]});
const body=Inter({subsets:["latin"],display:"swap",variable:"--fz-inter"});
type Locale="en"|"hi";
type Props={locale:Locale;capabilities:readonly string[]};
type Featured={id:string;name:string;offerCount:number};
export const premiumFontClasses=heading.variable+" "+body.variable;

export function PremiumHero({locale,capabilities,featured}:Props&{featured?:Featured}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale;
 const canQuote=capabilities.some(k=>["ingredient_rfq","contract","private_label","packaging","laboratory","agriculture","trade"].includes(k));
 return <section className="fz-premium-frame" aria-labelledby="premium-hero-title">
  <div className="fz-premium-hero">
   <div className="fz-hero-copy">
    <p className="fz-eyebrow"><span aria-hidden="true"/> {t("SOURCE · PROCESS · INNOVATE","सोर्सिंग · प्रसंस्करण · नवाचार")}</p>
    <h1 id="premium-hero-title">{t("Good food begins with","बेहतर खाद्य उत्पादों की")} <em>{t("better ingredients.","बेहतर शुरुआत।")}</em></h1>
    <p className="fz-hero-description">{t("Source ingredients, find manufacturers and bring your food brand to market.","सामग्री खरीदें, निर्माता खोजें और अपना खाद्य ब्रांड बाज़ार तक पहुँचाएँ।")}</p>
    <div className="fz-hero-actions"><a className="fz-lime-button" href="#explore-title">{t("Explore solutions","समाधान देखें")}<span aria-hidden="true">↗</span></a>{canQuote&&<Link className="fz-outline-button" href={root+"/quote"}>{t("Get a quote","कोटेशन पाएँ")}</Link>}</div>
    <div className="fz-hero-farm"><IndustryVisual name="farm" locale={locale}/><span>{t("From farm to finished product.","खेत से तैयार उत्पाद तक।")}</span></div>
   </div>
   <div className="fz-hero-scene">
    {/* Replace with final licensed transparent WebP artwork of falling ingredients when available. */}
    <div className="fz-hero-main"><IndustryVisual name="hero" locale={locale} hero/></div>
    <div className="fz-round-badge" aria-hidden="true"><svg viewBox="0 0 120 120"><defs><path id="fz-hero-ring" d="M60,60 m-43,0 a43,43 0 1,1 86,0 a43,43 0 1,1 -86,0"/></defs><text><textPath href="#fz-hero-ring" textLength="267">SOURCE • PROCESS • INNOVATE • </textPath></text></svg><span><JourneyIcon name="source"/></span></div>
    {featured&&canQuote&&<article className="fz-mini-product"><strong>{featured.name}</strong><p>{featured.offerCount} {t("available offers","उपलब्ध ऑफर")}</p><Link href={root+"/catalog?product="+featured.id}>{t("Compare & quote","तुलना और कोटेशन")} ↗</Link></article>}
   </div>
  </div>
 </section>;
}
type Solution={code:string;title:string;path:string};
const solutionPhotos:Record<string,IndustryVisualName>={"01":"shop","02":"sourcing","03":"farm","04":"manufacturing","05":"label","06":"laboratory","07":"packaging","08":"knowledge"};
export function PremiumSolutions({locale,sectors}:{locale:Locale;sectors:readonly Solution[]}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en;
 return <section className="home-section fz-solutions" aria-labelledby="explore-title"><div className="fz-section-heading"><div><p className="fz-eyebrow">{t("BUILT FOR FOOD BUSINESS","खाद्य व्यवसाय के लिए")}</p><h2 id="explore-title">{t("Explore our solutions","हमारे समाधान देखें")}</h2></div><p>{t("Choose what you need, from sourcing to selling.","सोर्सिंग से बिक्री तक अपनी ज़रूरत चुनें।")}</p></div><div className="fz-solution-grid" tabIndex={0} role="region" aria-label={t("Browse solutions","समाधान देखें")}>{sectors.map(s=><Link key={s.code} href={"/"+locale+s.path} className="fz-solution-card"><IndustryVisual name={solutionPhotos[s.code]??"sourcing"} locale={locale}/><div><h3>{s.title}</h3><span aria-hidden="true">↗</span></div></Link>)}</div></section>;
}
export function PremiumProcess({locale,capabilities}:Props){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale,has=(...ks:string[])=>ks.some(k=>capabilities.includes(k));
 const steps=[
 {title:t("Sourcing","सोर्सिंग"),description:t("Find ingredients and compare offers.","सामग्री और ऑफर देखें।"),icon:"source" as const,path:has("ingredient_rfq")?"/ingredients":"/harvest",show:has("ingredient_rfq","agriculture","trade")},
 {title:t("Processing","प्रसंस्करण"),description:t("Connect with production partners.","उत्पादन साझेदार खोजें।"),icon:"factory" as const,path:"/manufacturers",show:has("contract","private_label")},
 {title:t("Quality","गुणवत्ता"),description:t("Explore testing and supplier evidence.","परीक्षण और प्रमाण देखें।"),icon:"quality" as const,path:"/services?kind=laboratory",show:has("laboratory")},
 {title:t("Packaging","पैकेजिंग"),description:t("Plan packaging for your market.","बाज़ार के लिए पैकेजिंग चुनें।"),icon:"label" as const,path:has("packaging")?"/services?kind=packaging":"/label-studio",show:has("packaging","private_label")},
 {title:t("Delivery","डिलीवरी"),description:t("Manage commercial requests and fulfilment.","अनुरोध और डिलीवरी प्रबंधित करें।"),icon:"shop" as const,path:"/account",show:true}
 ].filter(s=>s.show);
 return <section id="how-it-works" className="home-section fz-process" aria-labelledby="fz-process-title"><div className="fz-section-heading"><div><p className="fz-eyebrow">{t("YOUR BUSINESS JOURNEY","आपकी व्यावसायिक यात्रा")}</p><h2 id="fz-process-title">{t("From source to shelf.","खेत से बाज़ार तक।")}</h2></div></div><ol>{steps.map((s,i)=><li key={s.title}><Link href={root+s.path}><span className="fz-step-icon"><JourneyIcon name={s.icon}/></span><div><span className="fz-step-number">0{i+1}</span><h3>{s.title}</h3><p>{s.description}</p></div></Link></li>)}</ol></section>;
}
export function MobileQuoteBar({locale,capabilities,phone,whatsapp}:Props&{phone?:string;whatsapp?:string}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale;
 const canQuote=capabilities.some(k=>["ingredient_rfq","contract","private_label","packaging","laboratory","agriculture","trade"].includes(k));
 if(!canQuote&&!phone&&!whatsapp)return null;
 return <nav className="fz-mobile-actions" aria-label={t("Contact and quotes","संपर्क और कोटेशन")}>{phone&&<a href={"tel:"+phone}>{t("Call","कॉल")}</a>}{whatsapp&&<a href={"https://wa.me/"+whatsapp} rel="noreferrer">{t("WhatsApp","WhatsApp")}</a>}{canQuote&&<Link className="fz-mobile-quote" href={root+"/quote"}>{t("Get quote","कोटेशन पाएँ")} ↗</Link>}</nav>;
}
