import {PublicBusinessDirectory} from "../../../components/public-business-directory";
import {PageEditorial} from "../../../components/page-editorial";
import {DirectoryMasthead} from "../../../components/directory-masthead";
import { costCopy } from "../../../locales/cost";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { notFound } from "next/navigation";
import { harvestCopy } from "../../../locales/harvest";
import { isLocale } from "../../../locales/messages";

export const dynamic = "force-dynamic";

type Offer = { id: string; crop: string; grade: string; collection_place: string; available_from: string; available_through: string;
  estimated_kg: number; indicative_inr_per_kg: number; supplier_name: string };

export default async function Harvest({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const query = (await searchParams).q;
  const q = typeof query === "string" ? query.trim().slice(0, 120) : "";
  const copy = harvestCopy[locale];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const result = url && key ? await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    .rpc("discover_harvest", { crop_query: q }) : null;
  const offers: Offer[] = result?.data ?? [];
  const currency = new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN", { style: "currency", currency: "INR" });

  return (
    <main className="site-shell public-page">
      <DirectoryMasthead locale={locale} title={copy.harvest} description={copy.intro} eyebrow={locale==="hi"?"कृषि व्यापार":"Agricultural trade"} visual="farm" quoteKind="farm"/>
      <Link className="w-fit underline" href={`/${locale}/processing-cost`}>{costCopy[locale].title}</Link>
      <form method="get" className="directory-search">
        <label className="grid flex-1 gap-2">{copy.search}
          <input className="account-input" type="search" name="q" maxLength={120} defaultValue={q} />
        </label>
        <button className="language-link home-primary" type="submit">{copy.find}</button>
      </form>
      <div className="directory-toolbar"><h2>{locale==="hi"?"फसल उपलब्धता":"Crop availability"}</h2>{result&&!result.error&&<span>{offers.length} {locale==="hi"?"दिख रहे ऑफर":"loaded offers"}</span>}</div>{!result || result.error ? <p role="alert">{copy.unavailable}</p> : offers.length ? (
        <ul className="catalog-grid">{offers.map((offer) => (
          <li key={offer.id} className="technical-panel harvest-card">
            <h2 className="text-xl font-semibold">{offer.crop}</h2>
            <p>{offer.supplier_name} · {offer.collection_place}</p>
            <dl><div><dt>{copy.grade}</dt><dd>{offer.grade}</dd></div><div><dt>{copy.estimate}</dt><dd>{offer.estimated_kg} kg</dd></div><div><dt>{locale==="hi"?"उपलब्धता":"Availability window"}</dt><dd>{offer.available_from} – {offer.available_through}</dd></div></dl><p className="ingredient-price">{currency.format(offer.indicative_inr_per_kg)} <span>/ kg</span></p><p className="text-xs text-[var(--muted)]">{copy.price}</p>
            <Link className="language-link home-primary w-fit" href={`/${locale}/account/sourcing?offer=${offer.id}`}>{copy.send}</Link>
          </li>
        ))}</ul>
      ) : <section className="empty-panel"><h2>{copy.none}</h2><Link className="language-link" href={"/"+locale+"/harvest"}>{locale==="hi"?"सभी फसलें देखें":"Browse all crops"}</Link></section>}
    
 <PublicBusinessDirectory locale={locale} sector="farm" query={q}/>
 <PageEditorial locale={locale} kind="harvest"/>
 </main>
  );
}
