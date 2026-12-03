import {SiteFooter} from "../../components/site-footer";
import {servicesCopy} from "../../locales/industry-services";
import {publicBusinessMode} from "../../server/modules/platform/mode-read";
import {publicDisplayCapabilities} from "../../lib/business-modes";
import {manufacturingCopy} from "../../locales/manufacturing";
import { masterCopy } from "../../locales/master-catalog";
import { harvestCopy } from "../../locales/harvest";
import { catalogCopy } from "../../locales/catalog";
import type { Metadata, Viewport } from "next";
import { MobileExperience } from "../../components/mobile-experience";
import { siteOrigin } from "../../lib/site-origin";
export const viewport: Viewport = { themeColor: "#103d30" };
import {SiteNavigation} from "../../components/site-navigation";
import { notFound } from "next/navigation";
import { identityCopy } from "../../locales/identity";
import { isLocale, locales, messages } from "../../locales/messages";
import "../globals.css";
import "../aurevia.css";
import "../premium.css";
import "../quote.css";
import "../discovery.css";
import "../cards.css";
import {premiumFontClasses} from "../../components/premium-home";

type LocaleParams = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return {
    title: messages[locale].brand,
    description: messages[locale].description,
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, statusBarStyle: "default" },
    icons: { icon: [{url:"/pwa-icon/48-v2.png",sizes:"48x48",type:"image/png"},{url:"/pwa-icon/192-v2.png",sizes:"192x192",type:"image/png"}], apple: [{url:"/pwa-icon/180-v2.png",sizes:"180x180",type:"image/png"}] },
    ...(siteOrigin() ? { metadataBase: new URL(siteOrigin()!) } : {}),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleParams & Readonly<{ children: React.ReactNode }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const mode=await publicBusinessMode();
  // Navigation is public discovery, not authorization to transact.
  const capabilities=publicDisplayCapabilities(mode);
  const allows=(...keys:string[])=>keys.some(key=>capabilities.includes(key));
  return (
    <html lang={locale}>
      <body className={premiumFontClasses}>
        <a href="#site-content" className="skip-link">{locale==="hi"?"मुख्य सामग्री पर जाएँ":"Skip to content"}</a>
        <MobileExperience locale={locale}/>
        <SiteNavigation locale={locale} brand={messages[locale].brand} account={identityCopy[locale].account} language={messages[locale].languages} entries={[
          ...(allows("b2c","d2c")?[{href:`/${locale}/shop`,label:locale==="hi"?"खाद्य दुकान":"Food shop"}]:[]),
          ...(allows("agriculture","trade")?[{href:`/${locale}/harvest`,label:harvestCopy[locale].harvest}]:[]),
          ...(allows("ingredient_rfq")?[{href:`/${locale}/ingredients`,label:catalogCopy[locale].ingredients},{href:`/${locale}/catalog`,label:masterCopy[locale].title}]:[]),
          ...(allows("contract","private_label")?[{href:`/${locale}/manufacturers`,label:manufacturingCopy[locale].directory}]:[]),
          ...(allows("private_label")?[{href:`/${locale}/label-studio`,label:locale==="hi"?"निजी ब्रांड स्टूडियो":"Private-label studio"}]:[]),
          ...(allows("laboratory")?[{href:`/${locale}/services?kind=laboratory`,label:servicesCopy[locale].lab}]:[]),
          ...(allows("packaging")?[{href:`/${locale}/services?kind=packaging`,label:servicesCopy[locale].packaging}]:[]),
          ...(allows("ingredient_rfq","contract","private_label","packaging","laboratory","agriculture","trade")?[{href:`/${locale}/quote`,label:locale==="hi"?"सप्लायर खोजें":"Find suppliers"}]:[]),
          {href:`/${locale}/learn`,label:locale==="hi"?"ज्ञान केंद्र":"Knowledge"},{href:`/${locale}/processing-cost`,label:locale==="hi"?"लागत कैलकुलेटर":"Cost calculators"}
        ]}/>
        <div className="site-content" id="site-content">{children}</div>
        <SiteFooter locale={locale} capabilities={capabilities}/>
      </body>
    </html>
  );
}
