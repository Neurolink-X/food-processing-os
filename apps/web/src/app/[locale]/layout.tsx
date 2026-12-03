import {manufacturingCopy} from "../../locales/manufacturing";
import { masterCopy } from "../../locales/master-catalog";
import { harvestCopy } from "../../locales/harvest";
import { catalogCopy } from "../../locales/catalog";
import type { Metadata } from "next";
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
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleParams & Readonly<{ children: React.ReactNode }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <html lang={locale}>
      <body>
        <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-6">
          <Link className="font-bold tracking-tight" href={`/${locale}`}>{messages[locale].brand}</Link>
          <Link className="underline" href={`/${locale}/harvest`}>{harvestCopy[locale].harvest}</Link>
          <Link className="underline" href={`/${locale}/ingredients`}>{catalogCopy[locale].ingredients}</Link>
          <Link className="underline" href={`/${locale}/catalog`}>{masterCopy[locale].title}</Link>
          <Link className="underline" href={`/${locale}/manufacturers`}>{manufacturingCopy[locale].directory}</Link>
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
        {children}
      </body>
    </html>
  );
}
