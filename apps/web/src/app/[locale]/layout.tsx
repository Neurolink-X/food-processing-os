import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
          <span className="font-bold tracking-tight">{messages[locale].brand}</span>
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
