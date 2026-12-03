import {createClient} from "@supabase/supabase-js";
import {FoodZenoJourney,FoodZenoResources,SolutionArt} from "../../components/foodzeno-journey";
import {BuyerTrust,BuyerValue,ProcessingGallery,BulkInquiry} from "../../components/buyer-home";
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
  return {title:locale==="hi"?"FoodZeno | खाद्य सोर्सिंग और निर्माण":"FoodZeno | Food sourcing, manufacturing and wholesale",description:messages[locale].description,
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
  {code:"01",icon:"M3 12h18M5 12l2 8h10l2-8M8 12l4-8 4 8",title:t("Food shop","खाद्य दुकान"),desc:t("Shop food packs and review prices, quantities and delivery terms.","योग्य विक्रेताओं के खाद्य पैक देखें।"),path:"/shop",show:allows("b2c","d2c")},
  {code:"02",icon:"M4 7h16v13H4zM4 7l8-4 8 4M12 7v13",title:t("Ingredients & wholesale","सामग्री और थोक"),desc:t("Find ingredients in bulk, compare suppliers and request quotations.","विनिर्देश, ऑफर और कोटेशन देखें।"),path:"/catalog",show:allows("ingredient_rfq")},
  {code:"03",icon:"M12 21V9M12 15C4 15 3 9 3 5c7 0 9 4 9 10M12 11c0-5 4-8 9-8 0 5-3 8-9 8",title:t("Farm sourcing","कृषि सोर्सिंग"),desc:t("Explore crop availability and sourcing opportunities.","फसल उपलब्धता और सोर्सिंग के अवसर।"),path:"/harvest",show:allows("agriculture","trade")},
  {code:"04",icon:"M3 21V9l6 4V8l6 4V3h4l2 18zM7 17h2m3 0h2m3 0h2",title:t("Manufacturing","खाद्य निर्माण"),desc:t("Find manufacturing partners and take your food product into production.","अनुबंध उत्पादन और निर्माण परियोजनाएँ।"),path:"/manufacturers",show:allows("contract","private_label")},
  {code:"05",icon:"M5 4h14v16H5zM8 8h8M8 12h8M8 16h4",title:t("Private label studio","प्राइवेट लेबल स्टूडियो"),desc:t("Create a packaging concept for your own food brand.","ब्रांड पैकेजिंग और उत्पाद की योजना।"),path:"/label-studio",show:allows("private_label")},
  {code:"06",icon:"M9 3h6M10 3v7l-5 9a1 1 0 0 0 1 2h12a1 1 0 0 0 1-2l-5-9V3M8 15h8",title:t("Food testing","खाद्य परीक्षण"),desc:t("Find food testing services and review laboratory capabilities.","प्रयोगशाला सेवाएँ खोजें और अनुरोध करें।"),path:"/services?kind=laboratory",show:allows("laboratory")},
  {code:"07",icon:"M3 6l9-3 9 3v12l-9 3-9-3zM3 6l9 4 9-4M12 10v11",title:t("Packaging","पैकेजिंग"),desc:t("Explore packaging options for your next food product.","खाद्य उत्पादों की पैकेजिंग सेवाएँ।"),path:"/services?kind=packaging",show:allows("packaging")},
  {code:"08",icon:"M3 5h7l2 2 2-2h7v15h-7l-2 1-2-1H3zM12 7v14",title:t("Knowledge centre","ज्ञान केंद्र"),desc:t("Learn about processing, quality and food business.","प्रसंस्करण, गुणवत्ता और खाद्य व्यवसाय सीखें।"),path:"/learn",show:true}
 ].filter(s=>s.show);
 return <main className="site-shell public-page market-home">
  <section className="editorial-hero">
    <div className="editorial-copy">
      <p className="editorial-kicker"><span aria-hidden="true"/> {t("FROM FARM TO FINISHED PRODUCT","खेत से तैयार उत्पाद तक")}</p>
      <h1>{t("Build better food products, faster.","बेहतर खाद्य उत्पाद बनाएँ, तेज़ी से।")}</h1>
      <p className="editorial-description">{t("One platform to source ingredients, find manufacturing partners, create your own food brand and grow your business.","सामग्री खरीदें, निर्माण साझेदार खोजें, अपना खाद्य ब्रांड बनाएँ और व्यवसाय बढ़ाएँ — एक ही मंच पर।")}</p>
      <div className="editorial-actions">
       <a href="#explore-title" className="editorial-primary">{t("Explore solutions","समाधान देखें")} <span aria-hidden="true">↗</span></a>
       <a href={allows("ingredient_rfq","contract","private_label")?"#bulk-inquiry":"#how-it-works"} className="editorial-secondary purpose-secondary">{allows("ingredient_rfq","contract","private_label")?t("Bulk inquiry","थोक पूछताछ"):t("See how it works","कैसे काम करता है")} <span aria-hidden="true">↗</span></a>
      </div>
    </div>
    <div className="hero-artwork">
     <IndustryVisual name="hero" locale={locale} hero/>

    </div>
  </section>
  <BuyerTrust locale={locale} capabilities={mode?.capabilities??[]}/>
  <section className="home-section editorial-services" aria-labelledby="explore-title"><div><p className="text-sm font-semibold text-[var(--accent)]">{t("SOLUTIONS","समाधान")}</p><h2 id="explore-title">{t("What can you do with FoodZeno?","FoodZeno से आप क्या कर सकते हैं?")}</h2></div>
   <div className="home-grid modern-solutions">{sectors.map(s=><Link href={root+s.path} className="home-sector-card" data-sector={s.code} key={s.code}><span className="sector-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={s.icon}/></svg></span><h3 className="font-semibold">{s.title}</h3><p className="text-sm text-[var(--muted)]">{s.desc}</p><SolutionArt code={s.code}/><span className="sector-cta">{t("Explore","देखें")} →</span></Link>)}</div>
  </section>
  <FoodZenoJourney locale={locale} capabilities={mode?.capabilities??[]}/>
  {allows("contract","private_label")&&<section className="editorial-feature"><IndustryVisual name="manufacturing" locale={locale}/><div><p className="editorial-kicker">{t("FOR FOOD ENTREPRENEURS","खाद्य उद्यमियों के लिए")}</p><h2>{t("Your idea. The right manufacturing partner.","आपका विचार। सही निर्माण साझेदार।")}</h2><p>{t("Discover eligible manufacturers, share your requirements and manage quotations and production projects.","योग्य निर्माता खोजें, आवश्यकताएँ साझा करें और कोटेशन व उत्पादन परियोजनाएँ प्रबंधित करें।")}</p><Link className="editorial-primary" href={root+"/manufacturers"}>{t("Explore manufacturing","निर्माण देखें")} <span aria-hidden="true">↗</span></Link>{allows("private_label")&&<Link className="editorial-secondary" href={root+"/label-studio"}>{t("Create a packaging concept","पैकेजिंग अवधारणा बनाएँ")} →</Link>}</div></section>}
  {allows("ingredient_rfq")&&(categories.length>0||products.some(p=>Number(p.offer_count)>0))&&<section className="home-section purpose-live" aria-labelledby="live-ingredients">
   <div className="directory-toolbar"><h2 id="live-ingredients">{t("Explore ingredients","सामग्री देखें")}</h2><Link className="sector-cta" href={root+"/ingredients"}>{t("Browse ingredients","सामग्री खोजें")} →</Link></div>
   {categories.length>0&&<div className="category-rail">{categories.slice(0,12).map(cat=><Link key={cat.id} href={root+"/ingredients?category="+cat.id} className="category-tile">{locale==="hi"?cat.name_hi:cat.name_en}<span aria-hidden="true">→</span></Link>)}</div>}
   {products.some(p=>Number(p.offer_count)>0)&&<div className="catalog-grid">{products.filter(p=>Number(p.offer_count)>0).slice(0,6).map(p=><article className="catalog-card" key={p.id}><p className="journey-kicker">{locale==="hi"?p.category_hi:p.category_en}</p><h3>{locale==="hi"?p.name_hi:p.name_en}</h3><p className="text-sm text-[var(--muted)]">{p.offer_count} {t("available offers","उपलब्ध ऑफर")}</p><Link className="language-link" href={root+"/catalog?product="+p.id}>{t("Compare offers","ऑफर तुलना")}</Link></article>)}</div>}
  </section>}
  {allows("contract","private_label")&&makers.length>0&&<section className="home-section purpose-live" aria-labelledby="live-makers"><div className="directory-toolbar"><h2 id="live-makers">{t("Discover manufacturers","निर्माता खोजें")}</h2><Link href={root+"/manufacturers"} className="sector-cta">{t("View directory","निर्देशिका देखें")} →</Link></div><div className="catalog-grid">{makers.slice(0,4).map(m=><article key={m.id} className="catalog-card"><h3>{m.name}</h3><p>{[m.city,m.region].filter(Boolean).join(", ")}</p><Link className="language-link" href={root+"/account/manufacturing?maker="+m.id}>{t("Request manufacturing","निर्माण अनुरोध")}</Link></article>)}</div></section>}
  <BuyerValue locale={locale} capabilities={mode?.capabilities??[]}/>
  <ProcessingGallery locale={locale} capabilities={mode?.capabilities??[]}/>
  <FoodZenoResources locale={locale}/>
  <BulkInquiry locale={locale} capabilities={mode?.capabilities??[]}/>
 </main>;
}
