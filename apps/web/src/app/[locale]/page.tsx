import Link from "next/link";
import Image from "next/image";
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
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const copy = messages[locale],mode=await publicBusinessMode(),root="/"+locale;
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const cards=[{image:"farm-sourcing",title:t("Source ingredients","खाद्य सामग्री खरीदें"),description:t("Explore farm supply and verified eligible ingredient offers.","कृषि आपूर्ति और योग्य सामग्री ऑफर देखें।"),path:mode?.capabilities.includes("ingredient_rfq")?"/catalog":"/harvest",show:mode?.capabilities.includes("ingredient_rfq")||mode?.capabilities.includes("agriculture")||mode?.capabilities.includes("trade")},{image:"processing",title:t("Plan food manufacturing","खाद्य उत्पादन की योजना"),description:t("Connect procurement, contract production and private-label projects.","खरीद, अनुबंध उत्पादन और निजी लेबल परियोजनाएँ।"),path:"/manufacturers",show:mode?.capabilities.includes("contract")||mode?.capabilities.includes("private_label")},{image:"quality",title:t("Quality and laboratory services","गुणवत्ता और प्रयोगशाला सेवाएँ"),description:t("Find reviewed laboratory service scopes and request evidence.","समीक्षित प्रयोगशाला सेवाएँ और प्रमाण अनुरोध।"),path:"/services?kind=laboratory",show:mode?.capabilities.includes("laboratory")}].filter(card=>card.show);
  return (
    <main className="site-shell pb-12 pt-10 sm:pt-14">
      <div className="home-intro"><p className="text-sm font-semibold uppercase tracking-wide">{t("India-first food industry platform","भारत-केंद्रित खाद्य उद्योग मंच")}</p><h1 className="max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl mt-3">{copy.title}</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed">{copy.description}</p>
      <p className="mt-8 text-sm font-medium text-[var(--muted)]">{copy.status}</p>
    <div className="mt-5 flex flex-wrap gap-3"><Link href={root+"/account"} className="language-link home-primary">{t("Open your workspace","अपना कार्यक्षेत्र खोलें")}</Link><Link href={"/"+locale+"/learn"} className="language-link">{locale==="hi"?"खाद्य प्रसंस्करण मार्गदर्शिका":"Food processing guide"}</Link></div></div>
    {cards.length>0&&<section className="mt-8 grid gap-4" aria-labelledby="explore-title"><h2 id="explore-title" className="text-xl font-semibold sm:text-2xl">{t("Explore the food supply chain","खाद्य आपूर्ति श्रृंखला देखें")}</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cards.map(card=><Link href={root+card.path} className="home-sector-card" key={card.image}><Image src={"/visuals/"+card.image+".svg"} alt="" width={640} height={360} unoptimized loading="lazy" className="w-full h-auto"/><div className="grid gap-2 p-4"><h3 className="font-semibold text-lg">{card.title}</h3><p className="text-sm text-[var(--muted)]">{card.description}</p><span className="text-sm font-semibold">{t("Explore","देखें")} →</span></div></Link>)}</div><p className="text-xs text-[var(--muted)]">{t("Illustrations represent workflows, not actual suppliers or facilities.","चित्र कार्यप्रवाह दर्शाते हैं, वास्तविक आपूर्तिकर्ता या सुविधाएँ नहीं।")}</p></section>}
    </main>
  );
}
