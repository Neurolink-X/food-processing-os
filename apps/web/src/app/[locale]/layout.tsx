import {SiteFooter} from "../../components/site-footer";
import {servicesCopy} from "../../locales/industry-services";
import {publicBusinessMode} from "../../server/modules/platform/mode-read";
import {modeCopy} from "../../locales/business-modes";
import {manufacturingCopy} from "../../locales/manufacturing";
import { masterCopy } from "../../locales/master-catalog";
import { harvestCopy } from "../../locales/harvest";
import { catalogCopy } from "../../locales/catalog";
import type { Metadata, Viewport } from "next";
import { MobileExperience } from "../../components/mobile-experience";
import { siteOrigin } from "../../lib/site-origin";
export const viewport: Viewport = { themeColor: "#214d32" };
import Link from "next/link";
import { notFound } from "next/navigation";
import { identityCopy } from "../../locales/identity";
import { isLocale, locales, messages } from "../../locales/messages";
import "../globals.css";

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
    icons: { apple: "/pwa-icon/192" },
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
  const allows=(...keys:string[])=>mode!==null&&keys.some(key=>mode.capabilities.includes(key));
  return (
    <html lang={locale}>
      <body>
        <MobileExperience locale={locale}/>
        <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-6">
          <Link className="font-bold tracking-tight" href={`/${locale}`}>{messages[locale].brand}</Link>
          {allows("agriculture","trade")&&<Link className="underline" href={`/${locale}/harvest`}>{harvestCopy[locale].harvest}</Link>}
          {allows("ingredient_rfq")&&<Link className="underline" href={`/${locale}/ingredients`}>{catalogCopy[locale].ingredients}</Link>}
          {allows("ingredient_rfq")&&<Link className="underline" href={`/${locale}/catalog`}>{masterCopy[locale].title}</Link>}
          {allows("contract","private_label")&&<Link className="underline" href={`/${locale}/manufacturers`}>{manufacturingCopy[locale].directory}</Link>}
          {allows("laboratory")&&<Link className="underline" href={`/${locale}/services?kind=laboratory`}>{servicesCopy[locale].lab}</Link>}
          {allows("packaging")&&<Link className="underline" href={`/${locale}/services?kind=packaging`}>{servicesCopy[locale].packaging}</Link>}
          <Link className="underline" href={`/${locale}/account`}>{identityCopy[locale].account}</Link>
          <nav aria-label={messages[locale].languages} className="flex flex-wrap gap-2">
            <Link className="language-link" href="/en" lang="en" hrefLang="en" aria-current={locale === "en" ? "page" : undefined}>
              English
            </Link>
            <Link className="language-link" href="/hi" lang="hi" hrefLang="hi" aria-current={locale === "hi" ? "page" : undefined}>
              हिन्दी
            </Link>
          </nav>
        </header>
        {mode&&<div className="mx-auto max-w-5xl px-6 text-xs text-[var(--muted)]">{modeCopy[locale].active}: {modeCopy[locale].names[mode.mode]}</div>}
        {children}
        <SiteFooter locale={locale}/>
      </body>
    </html>
  );
}
