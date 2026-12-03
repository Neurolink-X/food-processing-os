import Link from "next/link";
import {notFound} from "next/navigation";
import type {Metadata} from "next";
import {getPublicBusiness,businessSourceLinks} from "../../../../lib/discovery-search";
import {isLocale} from "../../../../locales/messages";
import {publicBusinessMode} from "../../../../server/modules/platform/mode-read";
import {enabledDiscoveryOptions} from "../../../../lib/discovery-options";
import {RequirementsBuilder} from "../../../../components/requirements-builder";
import {DirectoryMasthead} from "../../../../components/directory-masthead";

type Params = {params:Promise<{locale:string;businessId:string}>};

export async function generateMetadata({params}:Params):Promise<Metadata>{
  const {locale,businessId}=await params;
  const business=getPublicBusiness(businessId);
  if(!isLocale(locale)||!business)notFound();
  return {title:business.name+" | FoodZeno",description:business.summary[locale]};
}

export default async function BusinessProfile({params}:Params){
  const {locale,businessId}=await params;
  const business=getPublicBusiness(businessId);
  if(!isLocale(locale)||!business)notFound();
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const root="/"+locale;
  const mode=await publicBusinessMode();
  const enabled=enabledDiscoveryOptions(mode?.capabilities??[]);
  const option=enabled.find(item=>item.key===business.sector);
  const checklist=[
    t("Confirm the legal business name and current contact details on its own website.","आधिकारिक वेबसाइट पर कानूनी नाम और वर्तमान संपर्क जाँचें।"),
    t("Request the applicable license and current facility-specific evidence.","लागू लाइसेंस और सुविधा से संबंधित वर्तमान प्रमाण माँगें।"),
    t("Confirm the product, minimum quantity, full price, lead time and service area.","उत्पाद, न्यूनतम मात्रा, पूरा मूल्य, समय और सेवा क्षेत्र जाँचें।"),
    t("Validate payment details independently and retain a written agreement.","भुगतान विवरण स्वतंत्र रूप से जाँचें और लिखित समझौता रखें।")
  ];
  return (
    <main className="site-shell public-page fz-business-profile">
      <DirectoryMasthead locale={locale} title={business.name} description={business.summary[locale]} eyebrow={t("Public business reference","सार्वजनिक व्यवसाय जानकारी")}/>
      <div className="technical-layout">
        <div className="grid gap-4">
          <section className="technical-panel">
            <h2>{t("Business information","व्यवसाय जानकारी")}</h2>
            <dl>
              <div><dt>{t("Location","स्थान")}</dt><dd>{business.location}</dd></div>
              <div><dt>{t("Publicly described services","सार्वजनिक रूप से वर्णित सेवाएँ")}</dt><dd>{business.summary[locale]}</dd></div>
              <div><dt>{t("Source reviewed","स्रोत की समीक्षा")}</dt><dd>{business.reviewedOn}</dd></div>
            </dl>
            <p>{t("This is an independent public reference, not a verified FoodZeno merchant or an available offer.","यह स्वतंत्र सार्वजनिक जानकारी है, FoodZeno का सत्यापित विक्रेता या उपलब्ध ऑफर नहीं।")}</p>
          </section>
          <section className="technical-panel">
            <h2>{t("What to ask before buying","खरीदने से पहले क्या पूछें")}</h2>
            <p>{business.questions[locale]}</p>
            <ul className="fz-checklist">{checklist.map(item=><li key={item}>{item}</li>)}</ul>
          </section>
          <section className="technical-panel">
            <h2>{t("Sources","जानकारी के स्रोत")}</h2>
            <a className="fz-text-link" href={business.sourceUrl} target="_blank" rel="noopener noreferrer">{t("Official business website","आधिकारिक व्यवसाय वेबसाइट")} ↗</a>
            {business.secondaryUrl&&<a className="fz-text-link" href={business.secondaryUrl} target="_blank" rel="noopener noreferrer">IndiaMART ↗</a>}
            {businessSourceLinks(business.sector).filter(s=>s.name!=="IndiaMART").map(s=><a className="fz-text-link" key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.name} ↗</a>)}
          </section>
        </div>
        <aside className="technical-panel commercial-panel">
          <h2>{t("Contact this business","इस व्यवसाय से संपर्क करें")}</h2>
          <p>{t("Ask the business directly for current prices, availability and commercial terms. FoodZeno cannot send a request to this business until it joins the platform.","वर्तमान मूल्य, उपलब्धता और शर्तें सीधे व्यवसाय से पूछें। मंच से जुड़ने तक FoodZeno इसे अनुरोध नहीं भेज सकता।")}</p>
          <a className="fz-lime-button" href={business.contactUrl??business.sourceUrl} target="_blank" rel="noopener noreferrer">{t("Open official website","आधिकारिक वेबसाइट खोलें")} ↗</a>
          {option&&<Link className="fz-outline-button" href={root+"/quote?kind="+option.key}>{t("Find other suppliers","अन्य सप्लायर खोजें")}</Link>}
        </aside>
      </div>
      <RequirementsBuilder key={business.id} locale={locale} sector={business.sector} business={business.name}/>
    </main>
  );
}
