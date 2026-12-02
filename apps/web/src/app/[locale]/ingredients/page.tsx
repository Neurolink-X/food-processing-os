import { createClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { catalogCopy } from "../../../locales/catalog";
import { isLocale } from "../../../locales/messages";

export const dynamic = "force-dynamic";

type Listing = { id: string; name: string; description: string; supplier_name: string; minimum_kg: number; price_inr_per_kg: number };

export default async function Ingredients({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = catalogCopy[locale];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const result = url && key
    ? await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).rpc("public_ingredients")
    : null;
  const listings: Listing[] = result?.data ?? [];
  const number = new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN");
  const currency = new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN", { style: "currency", currency: "INR" });

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-semibold">{copy.ingredients}</h1>
      <p className="mt-3">{copy.intro}</p>
      {!result || result.error ? <p className="mt-6" role="alert">{copy.unavailable}</p> :
        listings.length === 0 ? <p className="mt-6">{copy.empty}</p> : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {listings.map((listing) => (
              <li key={listing.id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4">
                <h2 className="text-xl font-semibold">{listing.name}</h2>
                <p className="break-words">{listing.description}</p>
                <p>{listing.supplier_name}</p>
                <p>{copy.min} · {number.format(listing.minimum_kg)}</p>
                <p>{copy.price} · {currency.format(listing.price_inr_per_kg)}</p>
              </li>
            ))}
          </ul>
        )}
    </main>
  );
}
