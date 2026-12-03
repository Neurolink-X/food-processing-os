import Link from "next/link";
import {IndustryVisual,type IndustryVisualName} from "./industry-visual";
import {JourneyIcon} from "./foodzeno-journey";
import {Fraunces,Inter} from "next/font/google";

const heading=Fraunces({subsets:["latin"],display:"swap",variable:"--fz-serif",weight:["600","700"]});
const body=Inter({subsets:["latin"],display:"swap",variable:"--fz-inter"});
type Locale="en"|"hi";
type Props={locale:Locale;capabilities:readonly string[]};
export const premiumFontClasses=heading.variable+" "+body.variable;

export function PremiumHero({locale,capabilities}:Props){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale,has=(...keys:string[])=>keys.some(k=>capabilities.includes(k));
 const primary=has("ingredient_rfq")?{path:"/ingredients",label:t("Find ingredients","सामग्री खोजें")}:has("contract","private_label")?{path:"/manufacturers",label:t("Find manufacturers","निर्माता खोजें")}:has("b2c","d2c")?{path:"/shop",label:t("Shop food","खाद्य खरीदें")}:{path:"#explore-title",label:t("Explore solutions","समाधान देखें")};
 const journeys=[
 {icon:"source" as const,title:t("Source","सोर्सिंग"),path:has("ingredient_rfq")?"/ingredients":"/harvest",show:has("ingredient_rfq","agriculture","trade")},
 {icon:"factory" as const,title:t("Manufacture","निर्माण"),path:"/manufacturers",show:has("contract","private_label")},
 {icon:"label" as const,title:t("Build a brand","ब्रांड बनाएँ"),path:"/label-studio",show:has("private_label")},
 {icon:"shop" as const,title:t("Shop","खरीदें"),path:"/shop",show:has("b2c","d2c")}
 ].filter(j=>j.show);
 return <section className="fz-premium-frame fz-next-hero" aria-labelledby="premium-hero-title">
  <div className="fz-premium-hero">
   <div className="fz-hero-copy">
    <p className="fz-eyebrow"><span aria-hidden="true"/> {t("THE FOOD INDUSTRY, CONNECTED","खाद्य उद्योग, एक मंच पर")}</p>
    <h1 id="premium-hero-title">{t("From farm to","खेत से")} <em>{t("future-ready food.","भविष्य के खाद्य उत्पादों तक।")}</em></h1>
    <p className="fz-hero-description">{t("Discover ingredients, manufacturing partners and food products. Build your next food business in one place.","सामग्री, निर्माता और खाद्य उत्पाद खोजें। अपना अगला खाद्य व्यवसाय एक ही मंच पर बनाएँ।")}</p>
    <div className="fz-hero-actions"><Link className="fz-lime-button" href={primary.path.startsWith("#")?primary.path:root+primary.path}>{primary.label}<span aria-hidden="true">↗</span></Link>{primary.path!=="#explore-title"&&<a className="fz-outline-button" href="#explore-title">{t("Explore solutions","समाधान देखें")}</a>}</div>
   </div>
   <div className="fz-hero-scene">
    <div className="fz-hero-main"><IndustryVisual name="hero" locale={locale} hero/></div>
    <div className="fz-hero-editorial"><span aria-hidden="true"/><p>{t("From source to shelf","खेत से बाज़ार तक")}</p></div>
   </div>
  </div>
  {journeys.length>0&&<nav className="fz-hero-journeys" aria-label={t("Start your food business journey","अपनी खाद्य व्यवसाय यात्रा शुरू करें")}>{journeys.map(j=><Link key={j.path} href={root+j.path}><span className="fz-journey-icon"><JourneyIcon name={j.icon}/></span><strong>{j.title}</strong><span aria-hidden="true">↗</span></Link>)}</nav>}
 </section>;
}
type Solution={code:string;title:string;path:string;desc?:string};
const solutionPhotos:Record<string,IndustryVisualName>={"01":"shop","02":"sourcing","03":"farm","04":"manufacturing","05":"label","06":"laboratory","07":"packaging","08":"knowledge"};
export function PremiumSolutions({locale,sectors}:{locale:Locale;sectors:readonly Solution[]}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en;
 return <section className="home-section fz-solutions" aria-labelledby="explore-title"><div className="fz-section-heading"><div><p className="fz-eyebrow">{t("BUILT FOR FOOD BUSINESS","खाद्य व्यवसाय के लिए")}</p><h2 id="explore-title">{t("Explore our solutions","हमारे समाधान देखें")}</h2></div><p>{t("Choose what you need, from sourcing to selling.","सोर्सिंग से बिक्री तक अपनी ज़रूरत चुनें।")}</p></div><div className="fz-solution-grid" tabIndex={0} role="region" aria-label={t("Browse solutions","समाधान देखें")}>{sectors.map(s=><Link key={s.code} href={"/"+locale+s.path} className="fz-solution-card"><IndustryVisual name={solutionPhotos[s.code]??"sourcing"} locale={locale}/><div><div><h3>{s.title}</h3>{s.desc&&<p>{s.desc}</p>}</div><span aria-hidden="true">↗</span></div></Link>)}</div></section>;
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
