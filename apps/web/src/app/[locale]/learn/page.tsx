import Link from "next/link";
import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {siteOrigin} from "../../../lib/site-origin";
import {guides,guideSources} from "../../../lib/food-business-guides";
import {DirectoryMasthead} from "../../../components/directory-masthead";
import {IndustryVisual,type IndustryVisualName} from "../../../components/industry-visual";

const visuals:Record<string,IndustryVisualName>={
  ingredients:"sourcing",
  manufacturing:"manufacturing",
  "private-label":"label",
  packaging:"packaging",
  laboratory:"laboratory",
  farm:"farm",
  retail:"shop",
  launch:"knowledge",
  cost:"manufacturing",
  export:"packaging",
  compliance:"laboratory"
};

export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata>{
  const {locale}=await params;
  if(!isLocale(locale))notFound();
  const title=locale==="hi"?"खाद्य व्यवसाय गाइड":"Food business guides";
  const description=locale==="hi"?"खरीद, उत्पादन, पैकेजिंग और निर्यात की व्यावहारिक योजना बनाएँ।":"Practical guides for sourcing, manufacturing, packaging, cost planning and export readiness.";
  const origin=siteOrigin();
  return {title,description,...(origin?{alternates:{canonical:origin+"/"+locale+"/learn",languages:{en:origin+"/en/learn",hi:origin+"/hi/learn"}}}:{})};
}

export default async function Learn({params}:{params:Promise<{locale:string}>}){
  const {locale}=await params;
  if(!isLocale(locale))notFound();
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const root="/"+locale;
  return (
    <main className="site-shell public-page fz-learning-hub">
      <DirectoryMasthead
        locale={locale}
        title={t("Build your food business with confidence","विश्वास से अपना खाद्य व्यवसाय बनाएँ")}
        description={t("Practical steps, checklists and buying tools for every stage of your food business.","खाद्य व्यवसाय के हर चरण के लिए व्यावहारिक कदम, जाँच सूची और खरीद उपकरण।")}
        eyebrow={t("Food business guides","खाद्य व्यवसाय गाइड")}
        visual="knowledge"
      />
      <section className="fz-discovery-section" aria-labelledby="learning-title">
        <div className="fz-discovery-heading">
          <div>
            <h2 id="learning-title">{t("Choose what you want to learn","अपनी सीखने की आवश्यकता चुनें")}</h2>
            <p>{t("Explore a guide, check your readiness and take the next practical step.","गाइड देखें, अपनी तैयारी जाँचें और अगला व्यावहारिक कदम उठाएँ।")}</p>
          </div>
          <Link href={root+"/processing-cost"} className="fz-outline-button">{t("Calculate costs","लागत निकालें")} ↗</Link>
        </div>
        <div className="fz-guide-grid">
          {guides.map(guide=>(
            <Link href={root+"/learn/"+guide.id} key={guide.id} className="fz-guide-card">
              <IndustryVisual name={visuals[guide.id]??"knowledge"} locale={locale}/>
              <div>
                <h3>{guide.title[locale]}</h3>
                <p>{guide.summary[locale]}</p>
                <span>{guide.steps.length} {t("practical steps","व्यावहारिक कदम")} · {guide.checklist.length} {t("readiness checks","तैयारी जाँच")}</span>
                <strong>{t("Read guide","गाइड पढ़ें")} ↗</strong>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="fz-guide-resources">
        <h2>{t("Official resources","आधिकारिक स्रोत")}</h2>
        <p>{t("These guides help you prepare. Confirm applicable regulatory and technical requirements with qualified professionals and current official sources.","ये गाइड तैयारी में सहायता करते हैं। लागू नियम और तकनीकी आवश्यकताएँ योग्य विशेषज्ञ व वर्तमान आधिकारिक स्रोत से जाँचें।")}</p>
        <div className="fz-source-links">
          {guideSources.map(source=><a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.name} ↗</a>)}
        </div>
      </section>
    </main>
  );
}
