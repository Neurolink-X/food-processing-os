import {createClient} from "@supabase/supabase-js";
import {PageEditorial} from "../../components/page-editorial";
import {IndustryVisual} from "../../components/industry-visual";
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
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const client=url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
 const [facetResult,productResult,manufacturerResult]=await Promise.all([
  client&&allows("ingredient_rfq")?client.rpc("public_catalog_facets"):null,
  client&&allows("ingredient_rfq")?client.rpc("master_catalog",{term:"",page_number:1}):null,
  client&&allows("contract","private_label")?client.rpc("manufacturer_directory"):null
 ]);
 const categories=(facetResult?.error?[]:facetResult?.data?.categories??[]) as {id:string;name_en:string;name_hi:string}[];
 const products=(productResult?.error?[]:productResult?.data??[]) as {id:string;name_en:string;name_hi:string;category_en:string;category_hi:string;offer_count:number}[];
 const makers=(manufacturerResult?.error?[]:manufacturerResult?.data??[]) as {id:string;name:string;city:string;region:string}[];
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
  <section className="editorial-hero">
    <div className="editorial-copy">
      <p className="editorial-kicker"><span aria-hidden="true"/> {t("FROM FARM TO FINISHED PRODUCT","खेत से तैयार उत्पाद तक")}</p>
      <h1>{t("Good food starts here.\nGreat food businesses grow here.","बेहतर खाद्य उत्पाद। बेहतर खाद्य व्यवसाय।")}</h1>
      <p className="editorial-description">{t("From farm-fresh ingredients to value-added food products, discover sourcing, manufacturing and brand-building opportunities in one place.","कृषि सामग्री से मूल्यवर्धित खाद्य उत्पाद तक, सोर्सिंग, निर्माण और ब्रांड बनाने के अवसर एक ही जगह खोजें।")}</p>
      <div className="editorial-actions">
       {allows("ingredient_rfq")?<Link href={root+"/ingredients"} className="editorial-primary">{t("Source ingredients","सामग्री खोजें")} <span aria-hidden="true">↗</span></Link>:allows("b2c","d2c")?<Link href={root+"/shop"} className="editorial-primary">{t("Shop food","खाद्य खरीदें")} <span aria-hidden="true">↗</span></Link>:<Link href={root+"/account"} className="editorial-primary">{t("Get started","शुरू करें")} <span aria-hidden="true">↗</span></Link>}
       {allows("contract","private_label")?<Link href={root+"/manufacturers"} className="editorial-secondary">{t("Find manufacturers","निर्माता खोजें")} →</Link>:<Link href={root+"/learn"} className="editorial-secondary">{t("Explore food guides","खाद्य मार्गदर्शिका देखें")} →</Link>}
      </div>
      <div className="hero-benefits">
       <div><span aria-hidden="true">✳</span><strong>{t("Source smarter","स्मार्ट सोर्सिंग")}</strong><small>{t("Explore ingredients and commercial requirements.","सामग्री और व्यावसायिक आवश्यकताएँ समझें।")}</small></div>
       <div><span aria-hidden="true">↗</span><strong>{t("Build for growth","व्यवसाय बढ़ाएँ")}</strong><small>{t("Develop your next food business idea.","अपना अगला खाद्य व्यवसाय विकसित करें।")}</small></div>
      </div>
    </div>
    <div className="hero-artwork">
     <IndustryVisual name="hero" locale={locale} hero/>
     <div className="hero-caption-card"><span className="editorial-kicker">{t("FOOD BUSINESS","खाद्य व्यवसाय")}</span><strong>{t("From raw ingredients to a market-ready concept.","कच्ची सामग्री से बाज़ार के लिए उत्पाद अवधारणा तक।")}</strong><Link href={root+(allows("private_label")?"/label-studio":"/learn")} className="editorial-secondary">{t("Explore your next step","अगला कदम देखें")} ↗</Link></div>
    </div>
  </section>
  <nav className="editorial-pathways" aria-label={t("Choose your business journey","अपनी व्यावसायिक यात्रा चुनें")}>
   {allows("b2c","d2c")&&<Link href={root+"/shop"}><span className="path-index" aria-hidden="true">01</span><span><strong>{t("Shop food","खाद्य खरीदें")}</strong><small>{t("Food packs & brands","खाद्य पैक और ब्रांड")}</small></span><span aria-hidden="true">↗</span></Link>}
   {allows("ingredient_rfq")&&<Link href={root+"/ingredients"}><span className="path-index" aria-hidden="true">02</span><span><strong>{t("Buy in bulk","थोक में खरीदें")}</strong><small>{t("Ingredients & RFQs","सामग्री और RFQ")}</small></span><span aria-hidden="true">↗</span></Link>}
   {allows("contract","private_label")&&<Link href={root+"/manufacturers"}><span className="path-index" aria-hidden="true">03</span><span><strong>{t("Make a product","उत्पाद बनाएँ")}</strong><small>{t("Contract manufacturing","अनुबंध निर्माण")}</small></span><span aria-hidden="true">↗</span></Link>}
   <Link href={root+"/account"}><span className="path-index" aria-hidden="true">04</span><span><strong>{t("Manage business","व्यवसाय प्रबंधन")}</strong><small>{t("Your operations workspace","संचालन कार्यक्षेत्र")}</small></span><span aria-hidden="true">↗</span></Link>
  </nav>
  {allows("contract","private_label")&&<section className="editorial-feature"><IndustryVisual name="manufacturing" locale={locale}/><div><p className="editorial-kicker">{t("FOR FOOD ENTREPRENEURS","खाद्य उद्यमियों के लिए")}</p><h2>{t("Your idea. The right manufacturing partner.","आपका विचार। सही निर्माण साझेदार।")}</h2><p>{t("Discover eligible manufacturers, share your requirements and manage quotations and production projects.","योग्य निर्माता खोजें, आवश्यकताएँ साझा करें और कोटेशन व उत्पादन परियोजनाएँ प्रबंधित करें।")}</p><Link className="editorial-primary" href={root+"/manufacturers"}>{t("Explore manufacturing","निर्माण देखें")} <span aria-hidden="true">↗</span></Link>{allows("private_label")&&<Link className="editorial-secondary" href={root+"/label-studio"}>{t("Create a packaging concept","पैकेजिंग अवधारणा बनाएँ")} →</Link>}</div></section>}
  {allows("ingredient_rfq")&&<section className="home-section"><div className="directory-toolbar"><h2>{t("Source by ingredient category","श्रेणी के अनुसार सामग्री खोजें")}</h2><Link className="sector-cta" href={root+"/ingredients"}>{t("All categories","सभी श्रेणियाँ")} →</Link></div>{categories.length?<div className="category-rail">{categories.slice(0,12).map(cat=><Link key={cat.id} href={root+"/ingredients?category="+cat.id} className="category-tile">{locale==="hi"?cat.name_hi:cat.name_en}<span aria-hidden="true">→</span></Link>)}</div>:<p className="text-sm text-[var(--muted)]">{t("Browse the catalogue for currently published categories and supplier offers.","प्रकाशित श्रेणियाँ और ऑफर कैटलॉग में देखें।")}</p>}
   <div className="directory-toolbar"><h2>{t("Explore available ingredients","उपलब्ध सामग्री देखें")}</h2><Link className="sector-cta" href={root+"/catalog"}>{t("View catalogue","कैटलॉग देखें")} →</Link></div>{products.some(p=>Number(p.offer_count)>0)?<div className="catalog-grid">{products.filter(p=>Number(p.offer_count)>0).slice(0,6).map(p=><article className="catalog-card" key={p.id}><p className="journey-kicker">{locale==="hi"?p.category_hi:p.category_en}</p><h3>{locale==="hi"?p.name_hi:p.name_en}</h3><p className="text-sm text-[var(--muted)]">{p.offer_count} {t("eligible offers","योग्य ऑफर")}</p><Link className="language-link" href={root+"/catalog?product="+p.id}>{t("Compare offers","ऑफर तुलना")}</Link></article>)}</div>:<div className="market-note">{t("No eligible ingredients are featured at present. Browse the catalogue or manage supplier listings in your workspace.","अभी कोई पात्र सामग्री प्रदर्शित नहीं है। कैटलॉग या आपूर्तिकर्ता कार्यक्षेत्र देखें।")}</div>}</section>}
  {allows("contract","private_label")&&<section className="home-section"><div className="directory-toolbar"><h2>{t("Discover manufacturing partners","निर्माण साझेदार खोजें")}</h2><Link href={root+"/manufacturers"} className="sector-cta">{t("View directory","निर्देशिका देखें")} →</Link></div>{makers.length?<div className="catalog-grid">{makers.slice(0,4).map(m=><article key={m.id} className="catalog-card"><h3>{m.name}</h3><p className="text-sm">{[m.city,m.region].filter(Boolean).join(", ")}</p><Link className="language-link" href={root+"/account/manufacturing?maker="+m.id}>{t("Request manufacturing","निर्माण अनुरोध")}</Link></article>)}</div>:<div className="market-note">{t("Explore the manufacturer directory and submit project requirements as eligible partners become available.","निर्माता निर्देशिका देखें और योग्य साझेदार उपलब्ध होने पर परियोजना आवश्यकताएँ भेजें।")}</div>}</section>}
  <section className="home-section editorial-services" aria-labelledby="explore-title"><div><p className="text-sm font-semibold text-[var(--accent)]">{t("Explore the platform","प्लेटफ़ॉर्म देखें")}</p><h2 id="explore-title">{t("Everything along the food supply chain","खाद्य आपूर्ति श्रृंखला की सेवाएँ")}</h2></div>
   <div className="home-grid">{sectors.map(s=><Link href={root+s.path} className="home-sector-card" key={s.code}><span className="sector-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={s.icon}/></svg></span><h3 className="font-semibold">{s.title}</h3><p className="text-sm text-[var(--muted)]">{s.desc}</p><span className="sector-cta">{t("Explore","देखें")} →</span></Link>)}</div>
  </section>
  <section className="home-section"><h2>{t("Start with your business needs","अपनी व्यावसायिक ज़रूरत से शुरुआत करें")}</h2><div className="grid gap-3 sm:grid-cols-2"><div className="empty-panel"><h3 className="font-semibold">{t("Buy or source products","उत्पाद खरीदें या सोर्स करें")}</h3><p>{t("Compare published offers and use your workspace for requests and orders.","प्रकाशित ऑफर की तुलना करें और अनुरोध व ऑर्डर के लिए कार्यक्षेत्र खोलें।")}</p><Link href={root+"/account"} className="language-link">{t("Buyer workspace","खरीदार कार्यक्षेत्र")}</Link></div><div className="empty-panel"><h3 className="font-semibold">{t("Sell or manufacture","बेचें या निर्माण करें")}</h3><p>{t("Create your organisation, provide evidence and manage eligible listings and projects.","अपना संगठन बनाएँ, प्रमाण दें और योग्य लिस्टिंग व परियोजनाएँ प्रबंधित करें।")}</p><Link href={root+"/account"} className="language-link">{t("Business workspace","व्यवसाय कार्यक्षेत्र")}</Link></div></div></section>
  <section className="home-section home-growth" aria-labelledby="growth-title">
   <div className="growth-heading"><p className="editorial-kicker">{t("TURN IDEAS INTO PRODUCTS","विचार से उत्पाद तक")}</p><h2 id="growth-title">{t("More value at every stage of the food journey.","खाद्य यात्रा के हर चरण में अधिक मूल्य।")}</h2><p>{t("Whether you are sourcing a raw material, creating your own brand or preparing for larger orders, begin with the right business step.","कच्चा माल खरीदने, अपना ब्रांड बनाने या बड़े ऑर्डर की तैयारी के लिए सही कदम से शुरुआत करें।")}</p></div>
   <div className="growth-grid">
    {allows("agriculture","trade")&&<article><IndustryVisual name="sourcing" locale={locale}/><span className="editorial-kicker">{t("01 · SOURCE","01 · सोर्सिंग")}</span><h3>{t("Make seasonal produce more valuable","मौसमी उपज का मूल्य बढ़ाएँ")}</h3><p>{t("Explore harvest listings and evaluate crop grade, collection and processing suitability before committing to volume.","फसल सूची देखें और मात्रा तय करने से पहले ग्रेड, संग्रह और प्रसंस्करण उपयुक्तता जाँचें।")}</p><Link className="editorial-secondary" href={root+"/harvest"}>{t("Explore farm sourcing","कृषि सोर्सिंग देखें")} ↗</Link></article>}
    {allows("ingredient_rfq")&&<article><span className="editorial-kicker">{t("02 · PROCURE","02 · खरीद")}</span><h3>{t("Find ingredients for your next recipe","अगली रेसिपी की सामग्री खोजें")}</h3><p>{t("Compare product families, specifications, supplier offers and minimum order quantities in the catalogue.","कैटलॉग में उत्पाद श्रेणियाँ, विनिर्देश, सप्लायर ऑफर और न्यूनतम मात्रा तुलना करें।")}</p><Link className="editorial-secondary" href={root+"/catalog"}>{t("Explore catalogue","कैटलॉग देखें")} ↗</Link></article>}
    {allows("contract","private_label")&&<article><span className="editorial-kicker">{t("03 · DEVELOP","03 · विकास")}</span><h3>{t("Turn a product idea into a manufacturing brief","उत्पाद विचार को निर्माण विवरण बनाएँ")}</h3><p>{t("Plan a recipe, pilot quantity, pack format and target quality for your manufacturing discussion.","निर्माण चर्चा के लिए रेसिपी, पायलट मात्रा, पैक और गुणवत्ता तय करें।")}</p><Link className="editorial-secondary" href={root+"/manufacturers"}>{t("Discover manufacturers","निर्माता खोजें")} ↗</Link></article>}
    {allows("laboratory","packaging")&&<article><IndustryVisual name="laboratory" locale={locale}/><span className="editorial-kicker">{t("04 · PREPARE","04 · तैयारी")}</span><h3>{t("Prepare for a responsible launch","जिम्मेदार लॉन्च की तैयारी करें")}</h3><p>{t("Evaluate testing scope, packaging suitability and evidence before releasing a food product.","खाद्य उत्पाद जारी करने से पहले परीक्षण, पैकेजिंग और प्रमाण जाँचें।")}</p><Link className="editorial-secondary" href={root+(allows("laboratory")?"/services?kind=laboratory":"/services?kind=packaging")}>{t("Explore food services","खाद्य सेवाएँ देखें")} ↗</Link></article>}
   </div>
   <div className="growth-feature"><div><p className="editorial-kicker">{t("PLAN BEFORE YOU INVEST","निवेश से पहले योजना")}</p><h3>{t("A better food business begins with better numbers.","बेहतर खाद्य व्यवसाय की शुरुआत सही लागत से।")}</h3><p>{t("Evaluate yield, production cost and pricing assumptions before scaling your next product.","अगले उत्पाद का विस्तार करने से पहले उपज, उत्पादन लागत और मूल्य अनुमान जाँचें।")}</p></div><Link href={root+"/processing-cost"} className="editorial-primary">{t("Try cost calculators","लागत कैलकुलेटर देखें")} ↗</Link></div>
  </section>
  <PageEditorial locale={locale} kind="learn"/>
 </main>;
}
