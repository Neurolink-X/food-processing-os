import Link from "next/link";
import { procurementCopy } from "../../../locales/procurement";
import { createClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { catalogCopy } from "../../../locales/catalog";
import { isLocale } from "../../../locales/messages";

export const dynamic = "force-dynamic";

type Listing = { id: string; name: string; description: string; supplier_name: string; minimum_kg: number; price_inr_per_kg: number };

export default async function Ingredients({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string; page?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const search = await searchParams;
  const q = typeof search.q === "string" ? search.q.trim().slice(0, 120) : "";
  const rawPage = Number(search.page);
  const page = Number.isSafeInteger(rawPage) ? Math.min(1000, Math.max(1, rawPage)) : 1;
  const procurement = procurementCopy[locale];
  const pageLink = (index: number) => `?${new URLSearchParams({ q, page: String(index) })}`;
  const copy = catalogCopy[locale];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const result = url && key
    ? await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).rpc("search_ingredients", { term: q, page_number: page })
    : null;
  const listings: Listing[] = result?.data ?? [];
  const hasNext = listings.length > 20 && page < 1000;
  const number = new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN");
  const currency = new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN", { style: "currency", currency: "INR" });

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-semibold">{copy.ingredients}</h1>
      <p className="mt-3">{copy.intro}</p>
      <form method="get" className="mt-5 flex flex-wrap items-end gap-3">
        <label className="grid flex-1 gap-2">{procurement.search}
          <input className="account-input" type="search" name="q" maxLength={120} defaultValue={q} />
        </label>
        <button className="language-link" type="submit">{procurement.find}</button>
      </form>
      {!result || result.error ? <p className="mt-6" role="alert">{copy.unavailable}</p> :
        listings.length === 0 ? <p className="mt-6">{copy.empty}</p> : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {listings.slice(0, 20).map((listing) => (
              <li key={listing.id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4">
                <h2 className="text-xl font-semibold">{listing.name}</h2>
                <p className="break-words">{listing.description}</p>
                <p>{listing.supplier_name}</p>
                <p>{copy.min} · {number.format(listing.minimum_kg)}</p>
                <p>{copy.price} · {currency.format(listing.price_inr_per_kg)}</p>
                <Link className="mt-2 w-fit underline" href={`/${locale}/account/rfqs?listing=${listing.id}`}>{procurement.request}</Link>
              </li>
            ))}
          </ul>
        )}
      {(page > 1 || hasNext) && <div className="mt-6 flex gap-3">
        {page > 1 && <Link className="language-link" href={pageLink(page - 1)}>{procurement.previous}</Link>}
        {hasNext && <Link className="language-link" href={pageLink(page + 1)}>{procurement.next}</Link>}
      </div>}
    </main>
  );
}
