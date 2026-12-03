import Link from "next/link";
import {notFound} from "next/navigation";
import type {Metadata} from "next";
import {isLocale} from "../../../locales/messages";
import {publicBusinessMode} from "../../../server/modules/platform/mode-read";
import {publicDisplayCapabilities} from "../../../lib/business-modes";
import {discoverPartners,type PartnerResults} from "../../../server/modules/platform/discover-partners";
import {enabledDiscoveryOptions,directoryHref} from "../../../lib/discovery-options";
import {cleanSearch} from "../../../lib/discovery-search";
import {IndustryVisual,type IndustryVisualName} from "../../../components/industry-visual";
import {RequirementsBuilder} from "../../../components/requirements-builder";
import {PublicBusinessDirectory} from "../../../components/public-business-directory";
import type {DiscoverySector} from "../../../lib/discovery-types";

export const dynamic="force-dynamic";
const visuals:Record<DiscoverySector,IndustryVisualName>={
  ingredients:"sourcing",
  manufacturing:"manufacturing",
  "private-label":"label",
  packaging:"packaging",
  laboratory:"laboratory",
  farm:"farm",
  retail:"shop"
};

export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata>{
  const {locale}=await params;
  if(!isLocale(locale))notFound();
  return {
    title:locale==="hi"?"सप्लायर खोजें | FoodZeno":"Find suppliers | FoodZeno",
    description:locale==="hi"?"सामग्री, निर्माण, पैकेजिंग और परीक्षण के लिए सही व्यवसाय खोजें।":"Find food suppliers, manufacturers, packaging providers and testing laboratories."
  };
}

function RegisteredResults({locale,sector,term,result}:{locale:"en"|"hi";sector:DiscoverySector;term:string;result:PartnerResults}){
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const money=new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{style:"currency",currency:"INR"});
  const directory=directoryHref(locale,sector,term);
  return (
    <section id="supplier-results" className="fz-discovery-section" aria-labelledby="registered-title">
      <div className="fz-discovery-heading">
        <div>
          <p className="fz-eyebrow">{t("ON FOODZENO","FoodZeno पर")}</p>
          <h2 id="registered-title">{t("Suppliers you can contact here","यहाँ संपर्क करने योग्य सप्लायर")}</h2>
          <p>{t("Choose a published offer or business, then send your requirements through your account.","प्रकाशित ऑफर या व्यवसाय चुनें, फिर अपने खाते से आवश्यकताएँ भेजें।")}</p>
        </div>
        <Link className="fz-outline-button" href={directory}>{t("Browse all listings","सभी लिस्टिंग देखें")} ↗</Link>
      </div>
      {result.status==="unavailable"?(
        <div className="fz-discovery-notice" role="status">
          <p>{t("Current FoodZeno listings could not be loaded. Try again or explore the independent businesses below.","वर्तमान FoodZeno लिस्टिंग लोड नहीं हुईं। फिर प्रयास करें या नीचे अन्य व्यवसाय देखें।")}</p>
          <Link className="fz-text-link" href={"/"+locale+"/quote?"+new URLSearchParams({kind:sector,q:term})}>{t("Try again","फिर प्रयास करें")}</Link>
        </div>
      ):result.status==="directory"?(
        <div className="fz-discovery-notice">
          <p>{t("Food packs use the shopping and checkout flow rather than a supplier quotation.","खाद्य पैक के लिए खरीद और चेकआउट प्रक्रिया उपयोग होती है।")}</p>
          <Link className="fz-lime-button" href={directory}>{t("Find food packs","खाद्य पैक खोजें")}</Link>
        </div>
      ):result.items.length?(
        <div className="fz-business-grid">
          {result.items.map(item=>(
            <article className="fz-business-card" key={item.id}>
              <div className="fz-business-card-top">
                <span className="fz-business-mark" aria-hidden="true">{item.title.slice(0,1)}</span>
                <div><h3>{item.title}</h3>{item.provider!==item.title&&<p>{item.provider}</p>}{item.location&&<p>{item.location}</p>}</div>
              </div>
              {item.description&&<p className="fz-result-description">{item.description}</p>}
              {item.price!==undefined&&<p className="fz-result-price">{money.format(item.price)} <small>/ kg · {t("indicative","सांकेतिक")}</small></p>}
              {item.minimum!==undefined&&<p>{t("Minimum order","न्यूनतम ऑर्डर")}: {item.minimum} kg</p>}
              {(sector==="manufacturing"||sector==="private-label")&&<p className="fz-small-note">{t("Confirm production capability and product fit directly with the manufacturer.","उत्पादन क्षमता और उत्पाद उपयुक्तता निर्माता से जाँचें।")}</p>}
              <Link className="fz-lime-button" href={item.href}>{sector==="packaging"||sector==="laboratory"?t("View service","सेवा देखें"):t("Send requirements","आवश्यकताएँ भेजें")} ↗</Link>
            </article>
          ))}
        </div>
      ):(
        <div className="fz-discovery-notice" role="status">
          <h3>{t("No matching FoodZeno listings","FoodZeno पर कोई मिलान नहीं")}</h3>
          <p>{t("Try a shorter product name or browse the full category. You can also explore public business references below.","छोटा उत्पाद नाम खोजें या पूरी श्रेणी देखें। नीचे सार्वजनिक व्यवसाय भी देखें।")}</p>
          {term&&<Link className="fz-outline-button" href={"/"+locale+"/quote?kind="+sector}>{t("Clear search","खोज साफ़ करें")}</Link>}
        </div>
      )}
    </section>
  );
}

export default async function QuotePage({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{kind?:string;q?:string}>}){
  const {locale}=await params;
  if(!isLocale(locale))notFound();
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const root="/"+locale;
  const [query,mode]=await Promise.all([searchParams,publicBusinessMode()]);
  const options=enabledDiscoveryOptions(publicDisplayCapabilities(mode));
  const selected=options.find(option=>option.key===query.kind)??options[0];
  const term=cleanSearch(query.q);
  const result:PartnerResults|null=selected?(mode?await discoverPartners(locale,selected.key,term):{status:"unavailable",items:[]}):null;
  const selectedHref=(kind:DiscoverySector,q?:string)=>root+"/quote?"+new URLSearchParams(q?{kind,q}:{kind});
  return (
    <main className="site-shell public-page fz-quote-page fz-discovery">
      <section className="fz-quote-hero">
        <div>
          <p className="fz-eyebrow">{t("FIND YOUR BUSINESS PARTNER","अपना व्यवसाय साझेदार खोजें")}</p>
          <h1>{t("Find suppliers and get a price.","सप्लायर खोजें और कीमत जानें।")}</h1>
          <p>{t("Select a category, search for what you need and connect with a suitable business.","श्रेणी चुनें, अपनी ज़रूरत खोजें और सही व्यवसाय से जुड़ें।")}</p>
        </div>
        <IndustryVisual name="sourcing" locale={locale} hero/>
      </section>
      {selected&&result?(
        <>
          <section className="fz-quote-panel fz-discovery-search" aria-labelledby="quote-type">
            <h2 id="quote-type">{t("What do you need?","आपको क्या चाहिए?")}</h2>
            <nav className="fz-discovery-categories" aria-label={t("Business category","व्यवसाय श्रेणी")}>
              {options.map(option=>(
                <Link key={option.key} href={selectedHref(option.key)} aria-current={selected.key===option.key?"page":undefined}>
                  <IndustryVisual name={visuals[option.key]} locale={locale}/>
                  <strong>{option.title[locale]}</strong>
                </Link>
              ))}
            </nav>
            <div className="fz-discovery-search-box">
              <h3>{selected.title[locale]}</h3>
              <p>{selected.description[locale]}</p>
              {(selected.key==="manufacturing"||selected.key==="private-label")&&<p className="fz-small-note">{t("Search registered manufacturers by name or city; public business references also support product searches.","पंजीकृत निर्माता नाम या शहर से खोजें; सार्वजनिक व्यवसाय उत्पाद से भी खोजे जा सकते हैं।")}</p>}
              <form action={root+"/quote"} method="get" role="search">
                <input type="hidden" name="kind" value={selected.key}/>
                <label htmlFor="quote-term">{t("Search product, business or location","उत्पाद, व्यवसाय या स्थान खोजें")}</label>
                <div className="fz-discovery-input-row">
                  <input id="quote-term" type="search" name="q" maxLength={120} defaultValue={term} placeholder={selected.placeholder[locale]}/>
                  <button className="fz-lime-button" type="submit">{t("Find suppliers","सप्लायर खोजें")}<span aria-hidden="true">↗</span></button>
                </div>
              </form>
              <div className="fz-example-links" aria-label={t("Popular searches","लोकप्रिय खोज")}>
                {selected.examples.map(example=><Link key={example.en} href={selectedHref(selected.key,example[locale])}>{example[locale]}</Link>)}
              </div>
            </div>
          </section>
          <RegisteredResults locale={locale} sector={selected.key} term={term} result={result}/>
          <PublicBusinessDirectory locale={locale} sector={selected.key} query={term} limit={100}/>
          <RequirementsBuilder key={selected.key} locale={locale} sector={selected.key}/>
          <section className="fz-quote-panel fz-quote-steps" aria-labelledby="quote-next">
            <h2 id="quote-next">{t("How it works","यह कैसे काम करता है")}</h2>
            <ol>
              {[
                [t("Find a business","व्यवसाय खोजें"),t("Search by product or company, then compare what is available.","उत्पाद या कंपनी खोजें, फिर उपलब्ध विकल्प तुलना करें।")],
                [t("Share your needs","अपनी ज़रूरत बताएँ"),t("For a FoodZeno listing, sign in and enter the quantity, delivery date and specifications. For a public business, use its own website.","FoodZeno लिस्टिंग के लिए लॉगिन करके मात्रा, डिलीवरी तिथि और विनिर्देश दें। सार्वजनिक व्यवसाय के लिए उसकी वेबसाइट उपयोग करें।")],
                [t("Review the price","कीमत की समीक्षा करें"),t("The supplier confirms the price and terms. Review them before accepting.","सप्लायर कीमत और शर्तें पुष्टि करता है। स्वीकार करने से पहले समीक्षा करें।")]
              ].map(([title,description],index)=><li key={title}><span>{index+1}</span><div><h3>{title}</h3><p>{description}</p></div></li>)}
            </ol>
            <Link className="fz-outline-button" href={root+selected.account}>{t("My requests","मेरे अनुरोध")}</Link>
          </section>
          <section className="fz-quote-panel">
            <h2>{t("Frequently asked questions","अक्सर पूछे जाने वाले प्रश्न")}</h2>
            <details><summary>{t("Does searching send my request?","क्या खोज से अनुरोध भेजा जाता है?")}</summary><p>{t("No. You choose a supplier and submit the request yourself. Public references are contacted directly outside FoodZeno.","नहीं। आप सप्लायर चुनकर स्वयं अनुरोध भेजते हैं। सार्वजनिक व्यवसाय से FoodZeno के बाहर सीधे संपर्क करें।")}</p></details>
            <details><summary>{t("Are prices or delivery guaranteed?","क्या कीमत या डिलीवरी निश्चित है?")}</summary><p>{t("No. Ask the supplier to confirm the full price, stock and delivery conditions.","नहीं। सप्लायर से पूरी कीमत, स्टॉक और डिलीवरी शर्तें पुष्टि कराएँ।")}</p></details>
            <details><summary>{t("Are all businesses registered with FoodZeno?","क्या सभी व्यवसाय FoodZeno से जुड़े हैं?")}</summary><p>{t("No. Public business references are independently researched and clearly separated from registered listings.","नहीं। सार्वजनिक व्यवसाय स्वतंत्र शोध से लिए गए हैं और पंजीकृत लिस्टिंग से अलग दिखते हैं।")}</p></details>
          </section>
        </>
      ):(
        <section className="empty-panel"><h2>{t("Supplier discovery is currently unavailable","सप्लायर खोज अभी उपलब्ध नहीं है")}</h2><Link href={root} className="fz-outline-button">{t("Explore FoodZeno","FoodZeno देखें")}</Link></section>
      )}
    </main>
  );
}
