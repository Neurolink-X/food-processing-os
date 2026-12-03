import Link from "next/link";
import {notFound} from "next/navigation";
import type {Metadata} from "next";
import {isLocale} from "../../../../locales/messages";
import {getGuide,guideSources} from "../../../../lib/food-business-guides";
import {enabledDiscoveryOptions,directoryHref} from "../../../../lib/discovery-options";
import {publicBusinessMode} from "../../../../server/modules/platform/mode-read";
import {DirectoryMasthead} from "../../../../components/directory-masthead";
import {GuideChecklist} from "../../../../components/guide-checklist";
import {RequirementsBuilder} from "../../../../components/requirements-builder";

type Props={params:Promise<{locale:string;guideId:string}>};

export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {locale,guideId}=await params;
  const guide=getGuide(guideId);
  if(!isLocale(locale)||!guide)notFound();
  return {title:guide.title[locale]+" | FoodZeno",description:guide.summary[locale]};
}

export default async function GuidePage({params}:Props){
  const {locale,guideId}=await params;
  const guide=getGuide(guideId);
  if(!isLocale(locale)||!guide)notFound();
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const root="/"+locale;
  const mode=await publicBusinessMode();
  const enabled=enabledDiscoveryOptions(mode?.capabilities??[]);
  const available=guide.sector&&enabled.some(option=>option.key===guide.sector);
  return (
    <main className="site-shell public-page fz-guide-page">
      <DirectoryMasthead locale={locale} title={guide.title[locale]} description={guide.summary[locale]} eyebrow={t("Food business guide","खाद्य व्यवसाय गाइड")}/>
      <div className="fz-guide-layout">
        <section className="fz-guide-steps" aria-labelledby="guide-steps">
          <h2 id="guide-steps">{t("Step-by-step plan","चरणबद्ध योजना")}</h2>
          {guide.steps.map((step,index)=>(
            <article key={step.title.en}>
              <span className="fz-guide-number">{String(index+1).padStart(2,"0")}</span>
              <div>
                <h3>{step.title[locale]}</h3>
                <p>{step.body[locale]}</p>
              </div>
            </article>
          ))}
        </section>
        <GuideChecklist locale={locale} items={guide.checklist}/>
      </div>
      {guide.sector&&available&&<RequirementsBuilder locale={locale} sector={guide.sector}/>}
      <section className="fz-guide-resources">
        <h2>{t("Useful official resources","उपयोगी आधिकारिक स्रोत")}</h2>
        <p>{t("Confirm current product and destination-specific requirements with relevant authorities and qualified professionals.","वर्तमान उत्पाद और गंतव्य आवश्यकताएँ संबंधित प्राधिकरण और योग्य विशेषज्ञ से जाँचें।")}</p>
        <div className="fz-source-links">
          {guideSources.map(source=><a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.name} ↗</a>)}
        </div>
      </section>
      <div className="fz-detail-actions">
        {available&&guide.sector&&<Link className="fz-lime-button" href={directoryHref(locale,guide.sector)}>{t("Explore businesses","व्यवसाय देखें")} ↗</Link>}
        {available&&guide.sector&&<Link className="fz-outline-button" href={root+"/quote?kind="+guide.sector}>{t("Find suppliers","सप्लायर खोजें")}</Link>}
        <Link className="fz-outline-button" href={root+"/learn"}>{t("More guides","और गाइड देखें")}</Link>
      </div>
    </main>
  );
}
