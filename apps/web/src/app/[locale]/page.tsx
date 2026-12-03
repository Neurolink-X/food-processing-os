import {IndustryVisual, hasIndustryVisual} from "../../components/industry-visual";
import Link from "next/link";
import {publicBusinessMode} from "../../server/modules/platform/mode-read";
import type { Metadata } from "next";
import {siteOrigin} from "../../lib/site-origin";
import { notFound } from "next/navigation";
import { isLocale, messages } from "../../locales/messages";

export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata>{
  const {locale}=await params;if(!isLocale(locale))notFound();
  const origin=siteOrigin();
  return {title:messages[locale].brand,description:messages[locale].description,
    ...(origin?{alternates:{canonical:origin+"/"+locale,languages:{en:origin+"/en",hi:origin+"/hi"}},openGraph:{title:messages[locale].brand,description:messages[locale].description,url:origin+"/"+locale,type:"website",locale:locale==="hi"?"hi_IN":"en_IN"}}:{})};
}
export default async function Home({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();
 const mode=await publicBusinessMode(),root="/"+locale,t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const allows=(...keys:string[])=>keys.some(key=>mode?.capabilities.includes(key));
 const sectors=[
  {code:"01",icon:"M3 12h18M5 12l2 8h10l2-8M8 12l4-8 4 8",title:t("Food shop","खाद्य दुकान"),desc:t("Discover fixed-price food packs from eligible sellers.","योग्य विक्रेताओं के खाद्य पैक देखें।"),path:"/shop",show:allows("b2c","d2c")},
  {code:"02",icon:"M4 7h16v13H4zM4 7l8-4 8 4M12 7v13",title:t("Ingredients & wholesale","सामग्री और थोक"),desc:t("Find specifications, compare offers and request quotes.","विनिर्देश, ऑफर और कोटेशन देखें।"),path:"/catalog",show:allows("ingredient_rfq")},
  {code:"03",icon:"M12 21V9M12 15C4 15 3 9 3 5c7 0 9 4 9 10M12 11c0-5 4-8 9-8 0 5-3 8-9 8",title:t("Farm sourcing","कृषि सोर्सिंग"),desc:t("Explore crop availability and sourcing opportunities.","फसल उपलब्धता और सोर्सिंग के अवसर।"),path:"/harvest",show:allows("agriculture","trade")},
  {code:"04",icon:"M3 21V9l6 4V8l6 4V3h4l2 18zM7 17h2m3 0h2m3 0h2",title:t("Manufacturing","खाद्य निर्माण"),desc:t("Explore contract production and manufacturing projects.","अनुबंध उत्पादन और निर्माण परियोजनाएँ।"),path:"/manufacturers",show:allows("contract","private_label")},
  {code:"05",icon:"M5 4h14v16H5zM8 8h8M8 12h8M8 16h4",title:t("Private label studio","प्राइवेट लेबल स्टूडियो"),desc:t("Plan your brand packaging and product requirements.","ब्रांड पैकेजिंग और उत्पाद की योजना।"),path:"/label-studio",show:allows("private_label")},
  {code:"06",icon:"M9 3h6M10 3v7l-5 9a1 1 0 0 0 1 2h12a1 1 0 0 0 1-2l-5-9V3M8 15h8",title:t("Food testing","खाद्य परीक्षण"),desc:t("Discover laboratory scopes and request services.","प्रयोगशाला सेवाएँ खोजें और अनुरोध करें।"),path:"/services?kind=laboratory",show:allows("laboratory")},
  {code:"07",icon:"M3 6l9-3 9 3v12l-9 3-9-3zM3 6l9 4 9-4M12 10v11",title:t("Packaging","पैकेजिंग"),desc:t("Find packaging services for food products.","खाद्य उत्पादों की पैकेजिंग सेवाएँ।"),path:"/services?kind=packaging",show:allows("packaging")},
  {code:"08",icon:"M3 5h7l2 2 2-2h7v15h-7l-2 1-2-1H3zM12 7v14",title:t("Knowledge centre","ज्ञान केंद्र"),desc:t("Learn about processing, quality and food business.","प्रसंस्करण, गुणवत्ता और खाद्य व्यवसाय सीखें।"),path:"/learn",show:true}
 ].filter(s=>s.show);
 return <main className="site-shell public-page market-home">
  <section className={"home-intro"+(hasIndustryVisual("hero")?" has-photo":"")}><div>
   <p className="home-eyebrow">{t("Food commerce · manufacturing · sourcing","खाद्य व्यापार · निर्माण · सोर्सिंग")}</p>
   <h1 className="mt-3">{t("Build your food business. From source to shelf.","अपना खाद्य व्यवसाय बनाएँ। स्रोत से बाज़ार तक।")}</h1>
   <p className="mt-4 text-base sm:text-lg">{t("Discover ingredients, source food products, connect with manufacturers and manage your business in one place.","सामग्री खोजें, खाद्य उत्पाद खरीदें, निर्माताओं से जुड़ें और अपना व्यवसाय प्रबंधित करें।")}</p>
   {allows("ingredient_rfq")&&<form action={root+"/catalog"} method="get" className="home-search" role="search"><input className="account-input" name="q" type="search" maxLength={120} aria-label={t("Search ingredients","सामग्री खोजें")} placeholder={t("Search ingredients, e.g. turmeric or oats","सामग्री खोजें, जैसे हल्दी या ओट्स")}/><button className="language-link" type="submit">{t("Search","खोजें")}</button></form>}
   <div className="mt-5 flex flex-wrap gap-3"><Link className="language-link" href={root+"/account"}>{t("Open your workspace","अपना कार्यक्षेत्र खोलें")} →</Link><Link className="language-link hero-secondary" href={root+"/learn"}>{t("Food processing guide","खाद्य प्रसंस्करण मार्गदर्शिका")}</Link></div>
  </div><IndustryVisual name="hero" locale={locale} hero/></section>
  <div className="home-journeys" aria-label={t("Choose your business journey","अपनी व्यावसायिक यात्रा चुनें")}>
   {allows("b2c","d2c")&&<article className="journey-card"><span className="journey-kicker">{t("For consumers","उपभोक्ताओं के लिए")}</span><h3>{t("Shop food products","खाद्य उत्पाद खरीदें")}</h3><p>{t("Explore published food packs, prices and delivery terms.","प्रकाशित खाद्य पैक, कीमतें और डिलीवरी शर्तें देखें।")}</p><Link href={root+"/shop"}>{t("Visit food shop","खाद्य दुकान देखें")} →</Link></article>}
   {allows("ingredient_rfq")&&<article className="journey-card"><span className="journey-kicker">{t("For procurement teams","खरीद टीमों के लिए")}</span><h3>{t("Source in bulk","थोक में खरीदें")}</h3><p>{t("Search ingredient specifications and compare eligible supplier offers.","सामग्री विनिर्देश खोजें और योग्य ऑफर की तुलना करें।")}</p><Link href={root+"/ingredients"}>{t("Explore wholesale","थोक खोजें")} →</Link></article>}
   {allows("contract","private_label")&&<article className="journey-card"><span className="journey-kicker">{t("For food brands","खाद्य ब्रांडों के लिए")}</span><h3>{t("Make your own product","अपना उत्पाद बनाएँ")}</h3><p>{t("Find manufacturing services and manage production requirements.","निर्माण सेवाएँ खोजें और उत्पादन आवश्यकताएँ प्रबंधित करें।")}</p><Link href={root+"/manufacturers"}>{t("Explore manufacturing","निर्माण देखें")} →</Link></article>}
  </div>
  <section className="home-section" aria-labelledby="explore-title"><div><p className="text-sm font-semibold text-[var(--accent)]">{t("Explore the platform","प्लेटफ़ॉर्म देखें")}</p><h2 id="explore-title">{t("Everything along the food supply chain","खाद्य आपूर्ति श्रृंखला की सेवाएँ")}</h2></div>
   <div className="home-grid">{sectors.map(s=><Link href={root+s.path} className="home-sector-card" key={s.code}><span className="sector-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={s.icon}/></svg></span><h3 className="font-semibold">{s.title}</h3><p className="text-sm text-[var(--muted)]">{s.desc}</p><span className="sector-cta">{t("Explore","देखें")} →</span></Link>)}</div>
  </section>
  <section className="home-section"><h2>{t("Start with your business needs","अपनी व्यावसायिक ज़रूरत से शुरुआत करें")}</h2><div className="grid gap-3 sm:grid-cols-2"><div className="empty-panel"><h3 className="font-semibold">{t("Buy or source products","उत्पाद खरीदें या सोर्स करें")}</h3><p>{t("Compare published offers and use your workspace for requests and orders.","प्रकाशित ऑफर की तुलना करें और अनुरोध व ऑर्डर के लिए कार्यक्षेत्र खोलें।")}</p><Link href={root+"/account"} className="language-link">{t("Buyer workspace","खरीदार कार्यक्षेत्र")}</Link></div><div className="empty-panel"><h3 className="font-semibold">{t("Sell or manufacture","बेचें या निर्माण करें")}</h3><p>{t("Create your organisation, provide evidence and manage eligible listings and projects.","अपना संगठन बनाएँ, प्रमाण दें और योग्य लिस्टिंग व परियोजनाएँ प्रबंधित करें।")}</p><Link href={root+"/account"} className="language-link">{t("Business workspace","व्यवसाय कार्यक्षेत्र")}</Link></div></div></section>
 </main>;
}
