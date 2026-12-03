import Link from "next/link";
import {publicBusinessMode} from "../server/modules/platform/mode-read";
import {enabledDiscoveryOptions} from "../lib/discovery-options";
import {businessSourceLinks,searchPublicBusinesses} from "../lib/discovery-search";
import type {DiscoverySector,PublicBusiness} from "../lib/discovery-types";

type Locale = "en" | "hi";
type Props = {
  locale: Locale;
  sector: DiscoverySector;
  query?: string;
  limit?: number;
};

function BusinessCard({locale,item}:{locale:Locale;item:PublicBusiness}) {
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  return (
    <article className="fz-business-card">
      <div className="fz-business-card-top">
        <span className="fz-business-mark" aria-hidden="true">{item.name.slice(0,1)}</span>
        <div>
          <h3>{item.name}</h3>
          <p>{item.location}</p>
        </div>
      </div>
      <p>{item.summary[locale]}</p>
      <span className="fz-source-label">{t("Public business reference","सार्वजनिक व्यवसाय जानकारी")}</span>
      <div className="fz-business-actions">
        <Link className="fz-outline-button" href={"/"+locale+"/businesses/"+item.id}>
          {t("View business","व्यवसाय देखें")}
        </Link>
        <a className="fz-text-link" href={item.contactUrl??item.sourceUrl} rel="noopener noreferrer" target="_blank">
          {t("Official website","आधिकारिक वेबसाइट")} ↗
        </a>
      </div>
    </article>
  );
}

export async function PublicBusinessDirectory({locale,sector,query="",limit=6}:Props) {
  const mode=await publicBusinessMode();
  if(!enabledDiscoveryOptions(mode?.capabilities??[]).some(option=>option.key===sector))return null;
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const matches=searchPublicBusinesses(sector,query);
  const suggestions=query&&!matches.length?searchPublicBusinesses(sector,"").slice(0,3):[];
  const shown=matches.length?matches.slice(0,limit):suggestions;
  return (
    <section className="fz-discovery-section" aria-label={t("Public business references","सार्वजनिक व्यवसाय जानकारी")}>
      <div className="fz-discovery-heading">
        <div>
          <p className="fz-eyebrow">{t("DISCOVER MORE BUSINESSES","और व्यवसाय खोजें")}</p>
          <h2>{t("Businesses to explore","इन व्यवसायों को देखें")}</h2>
          <p>{t("Research-based references from public business websites. These businesses are not confirmed FoodZeno sellers; contact them directly for current offers.","सार्वजनिक वेबसाइटों से शोध आधारित जानकारी। ये FoodZeno के पुष्टि किए हुए विक्रेता नहीं हैं; वर्तमान ऑफर सीधे पूछें।")}</p>
        </div>
      </div>
      {query&&!matches.length&&<p className="fz-discovery-notice" role="status">
        {t("No exact public reference matched your search. Here are other businesses in this category, not exact matches.","खोज से कोई सटीक सार्वजनिक व्यवसाय नहीं मिला। इसी श्रेणी के अन्य व्यवसाय नीचे हैं, ये सटीक मिलान नहीं हैं।")}
      </p>}
      <div className="fz-business-grid">
        {shown.map(item=><BusinessCard key={item.id} locale={locale} item={item}/>)}
      </div>
      <div className="fz-source-links">
        <h3>{t("More places to search and check credentials","खोज और प्रमाण जाँचने के अन्य स्रोत")}</h3>
        {businessSourceLinks(sector).map(source=>(
          <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.name} ↗</a>
        ))}
        <a href={"https://www.google.com/search?"+new URLSearchParams({q:(query||sector)+" food business supplier India"})} target="_blank" rel="noopener noreferrer">{t("Search Google","Google पर खोजें")} ↗</a>
      </div>
    </section>
  );
}
