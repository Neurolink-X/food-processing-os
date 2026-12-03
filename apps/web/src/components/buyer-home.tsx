import Link from "next/link";
import {IndustryVisual,hasIndustryVisual} from "./industry-visual";
import {JourneyIcon} from "./foodzeno-journey";

type Locale="en"|"hi";
type Props={locale:Locale;capabilities:readonly string[]};

export function BuyerTrust({locale}:Props){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en;
 return <section className="buyer-trust" aria-label={t("Buyer quality checklist","खरीदार गुणवत्ता सूची")}>
  <div className="buyer-trust-heading"><span className="purpose-icon"><JourneyIcon name="quality"/></span><div><strong>{t("Check supplier credentials","आपूर्तिकर्ता प्रमाण जाँचें")}</strong><p>{t("Verify applicable certificates and scope before ordering.","ऑर्डर से पहले लागू प्रमाणपत्र और दायरा जाँचें।")}</p></div></div>
  <div className="buyer-trust-items">{["FSSAI","ISO","HACCP"].map(name=><span key={name}>{name}<small>{t("Check scope","दायरा जाँचें")}</small></span>)}</div>
 </section>;
}

export function BuyerValue({locale,capabilities}:Props){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale;
 const has=(...keys:string[])=>keys.some(k=>capabilities.includes(k));
 const benefits=[
  {icon:"source" as const,title:t("Compare before you buy","खरीद से पहले तुलना करें"),copy:t("Review available product specifications, quantities and commercial offers.","उपलब्ध उत्पाद विनिर्देश, मात्रा और व्यावसायिक ऑफर देखें।"),href:"/ingredients",show:has("ingredient_rfq")},
  {icon:"factory" as const,title:t("Find a production partner","निर्माण साझेदार खोजें"),copy:t("Explore manufacturers and share a product brief through your workspace.","निर्माता खोजें और कार्यक्षेत्र से उत्पाद विवरण साझा करें।"),href:"/manufacturers",show:has("contract","private_label")},
  {icon:"quality" as const,title:t("Plan quality checks","गुणवत्ता जाँच की योजना"),copy:t("Explore laboratory services and clarify testing requirements.","प्रयोगशाला सेवाएँ देखें और परीक्षण आवश्यकताएँ स्पष्ट करें।"),href:"/services?kind=laboratory",show:has("laboratory")},
  {icon:"growth" as const,title:t("Plan your costs","अपनी लागत की योजना"),copy:t("Estimate processing costs before committing to production.","उत्पादन से पहले प्रसंस्करण लागत का अनुमान लगाएँ।"),href:"/processing-cost",show:true}
 ].filter(b=>b.show);
 return <section className="home-section buyer-value" aria-labelledby="buyer-value-title"><div className="purpose-heading"><h2 id="buyer-value-title">{t("Why choose FoodZeno?","FoodZeno क्यों चुनें?")}</h2></div><div className="buyer-value-grid">{benefits.map(b=><Link key={b.href} href={root+b.href}><span className="purpose-icon"><JourneyIcon name={b.icon}/></span><h3>{b.title}</h3><p>{b.copy}</p><span className="buyer-arrow" aria-hidden="true">↗</span></Link>)}</div></section>;
}

export function ProcessingGallery({locale,capabilities}:Props){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale;
 if(!capabilities.some(c=>["contract","private_label","laboratory","ingredient_rfq"].includes(c)))return null;
 const scenes=[
  {name:"sourcing" as const,title:t("Ingredient preparation","सामग्री तैयारी"),show:capabilities.includes("ingredient_rfq")},
  {name:"manufacturing" as const,title:t("Processing equipment","प्रसंस्करण उपकरण"),show:capabilities.some(c=>["contract","private_label"].includes(c))},
  {name:"laboratory" as const,title:t("Product testing","उत्पाद परीक्षण"),show:capabilities.includes("laboratory")}
 ].filter(s=>s.show&&hasIndustryVisual(s.name));
 if(!scenes.length)return null;
 return <section className="home-section buyer-gallery" aria-labelledby="gallery-title"><div className="purpose-heading"><div><h2 id="gallery-title">{t("Explore food processing facilities","खाद्य प्रसंस्करण सुविधाएँ देखें")}</h2><p>{t("Illustrative industry scenes, not FoodZeno-owned facilities.","उद्योग के सांकेतिक दृश्य, FoodZeno की अपनी सुविधाएँ नहीं।")}</p></div>{capabilities.some(c=>["contract","private_label"].includes(c))&&<Link href={root+"/manufacturers"} className="editorial-secondary">{t("Explore manufacturers","निर्माता देखें")} ↗</Link>}</div><div className="buyer-gallery-grid">{scenes.map(s=><article key={s.name}><IndustryVisual name={s.name} locale={locale}/><h3>{s.title}</h3></article>)}</div></section>;
}

export function BulkInquiry({locale,capabilities}:Props){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale,canSource=capabilities.includes("ingredient_rfq"),canMake=capabilities.some(c=>["contract","private_label"].includes(c));
 if(!canSource&&!canMake)return null;
 return <section id="bulk-inquiry" className="home-section buyer-inquiry" aria-labelledby="inquiry-title"><div><p className="editorial-kicker">{t("FOR BUSINESS BUYERS","व्यावसायिक खरीदारों के लिए")}</p><h2 id="inquiry-title">{t("Request bulk supply.","थोक आपूर्ति का अनुरोध करें।")}</h2><p>{t("Find suitable offers, then submit your quantity, delivery needs and specifications through the secure quotation workflow.","उपयुक्त ऑफर खोजें, फिर सुरक्षित कोटेशन प्रक्रिया में मात्रा, डिलीवरी और विनिर्देश भेजें।")}</p></div>
 <div className="buyer-inquiry-form"><Link className="editorial-primary" href={root+"/quote"}>{t("Explore all quote options","सभी कोटेशन विकल्प देखें")} ↗</Link>{canSource&&<form method="get" action={root+"/ingredients"}><label htmlFor="bulk-product">{t("What product or ingredient do you need?","आपको कौन सा उत्पाद या सामग्री चाहिए?")}</label><input id="bulk-product" name="q" type="search" maxLength={120} required placeholder={t("e.g. mango pulp, turmeric, flour","जैसे आम का पल्प, हल्दी, आटा")} /><button className="editorial-primary" type="submit">{t("Find bulk offers","थोक ऑफर खोजें")} ↗</button><p>{t("Choose a supplier offer to request a quote. No inquiry is sent from this search alone.","कोटेशन के लिए सप्लायर ऑफर चुनें। केवल इस खोज से अनुरोध नहीं भेजा जाता।")}</p></form>}{canMake&&<Link href={root+"/manufacturers"} className="editorial-secondary">{t("Need contract manufacturing instead?","अनुबंध निर्माण चाहिए?")} ↗</Link>}{canSource&&<Link href={root+"/account/rfqs"} className="editorial-secondary">{t("Manage quote requests","कोटेशन अनुरोध प्रबंधित करें")} ↗</Link>}{canMake&&<Link href={root+"/account/manufacturing"} className="editorial-secondary">{t("Manage manufacturing projects","निर्माण परियोजनाएँ प्रबंधित करें")} ↗</Link>}</div>
 </section>;
}
