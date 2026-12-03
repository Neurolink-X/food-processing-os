import Link from "next/link";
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

  const copy = messages[locale];
  return (
    <main className="mx-auto max-w-5xl px-6 pb-16 pt-16 sm:pt-24">
      <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">{copy.title}</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed">{copy.description}</p>
      <p className="mt-8 text-sm font-medium text-[var(--muted)]">{copy.status}</p>
    <Link href={"/"+locale+"/learn"} className="mt-6 inline-block underline">{locale==="hi"?"खाद्य प्रसंस्करण मार्गदर्शिका":"Food processing guide"}</Link>
      <p className="mt-5 text-sm">{locale==="hi"?"ऐप इंस्टॉल करने के लिए ब्राउज़र का Install विकल्प या iOS Safari में Share → Add to Home Screen चुनें।":"To install, use your browser’s Install option, or on iOS Safari choose Share → Add to Home Screen."}</p>
    </main>
  );
}
