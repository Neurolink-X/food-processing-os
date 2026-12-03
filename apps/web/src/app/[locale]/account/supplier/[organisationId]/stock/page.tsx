import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../../../components/submit-button";
import { isLocale } from "../../../../../../locales/messages";
import { stockCopy } from "../../../../../../locales/stock";
import { identityClient } from "../../../../../../server/modules/identity/client";
import { changeStock } from "../../../../../../server/modules/procurement/stock-actions";

export const dynamic = "force-dynamic";

type Lot = { id: string; listing_id: string; batch_reference: string; quantity_kg: number; best_before: string; status: "available" | "hold"; state_note: string | null };

export default async function SupplierStock({ params, searchParams }: {
  params: Promise<{ locale: string; organisationId: string }>;
  searchParams: Promise<{ stock?: string }>;
}) {
  const { locale, organisationId } = await params;
  if (!isLocale(locale) || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(organisationId)) notFound();
  const client = await identityClient();
  const session = await client?.auth.getUser();
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`/${locale}/auth/login`);
  const [membership, offerings] = await Promise.all([
    client.from("organisation_memberships").select("role").eq("user_id", session.data.user.id).eq("organisation_id", organisationId).maybeSingle(),
    client.from("ingredient_listings").select("id,name").eq("organisation_id", organisationId).order("name"),
  ]);
  if (!membership.data) notFound();

  const listings = new Map<string, string>((offerings.data ?? []).map((item) => [item.id, item.name]));
  const results = listings.size ? await client.from("ingredient_stock_lots")
    .select("id,listing_id,batch_reference,quantity_kg,best_before,status,state_note,ingredient_listings!inner(organisation_id)")
    .eq("ingredient_listings.organisation_id", organisationId).order("best_before").order("id") : null;
  const lots: Lot[] = results?.data ?? [];
  const owner = membership.data.role === "owner";
  const editor = owner || membership.data.role === "manager";
  const copy = stockCopy[locale];
  const { stock } = await searchParams;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  return (
    <main className="mx-auto grid max-w-3xl gap-5 px-6 py-12">
      <Link className="underline" href={`/${locale}/account/supplier/${organisationId}`}>{copy.back}</Link>
      <h1 className="text-3xl font-semibold">{copy.stock}</h1>
      {stock === "saved" && <p role="status">{copy.saved}</p>}
      {stock === "error" && <p role="alert">{copy.stockError}</p>}
      {(offerings.error || results?.error) && <p role="alert">{copy.loadError}</p>}
      {editor && listings.size > 0 && <form className="grid gap-3 rounded-lg border border-[var(--border)] p-4" action={changeStock.bind(null, locale, organisationId, "lot")}>
        <h2 className="text-xl font-semibold">{copy.record}</h2>
        <p>{copy.initialHold}</p>
        <label>{copy.listing}<select className="account-input" name="listing" required>
          {[...listings].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <label>{copy.batch}<input className="account-input" name="batch" minLength={2} maxLength={80} required /></label>
        <label>{copy.quantity}<input className="account-input" name="amount" type="number" min="0.001" max="999999999.999" step="0.001" required /></label>
        <label>{copy.expiry}<input className="account-input" name="expiry" type="date" min={today} required /></label>
        <SubmitButton label={copy.record} waiting={copy.waiting} />
      </form>}
      {lots.length ? <ul className="grid gap-4">{lots.map((lot) => (
        <li key={lot.id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4">
          <h2 className="font-semibold">{listings.get(lot.listing_id)} · {lot.batch_reference}</h2>
          <p>{copy.quantity} {lot.quantity_kg} · {copy.expiry} {lot.best_before}</p>
          <p>{lot.best_before < today ? copy.expired : copy[lot.status]}{lot.state_note && ` · ${lot.state_note}`}</p>
          {owner && (lot.status === "available" || lot.best_before >= today) &&
            <form className="grid gap-3" action={changeStock.bind(null, locale, organisationId, "state")}>
              <input type="hidden" name="lot" value={lot.id} />
              <input type="hidden" name="state" value={lot.status === "available" ? "hold" : "available"} />
              <label>{copy.reason}<input className="account-input" name="note" minLength={3} maxLength={500} required /></label>
              <SubmitButton label={lot.status === "available" ? copy.markHold : copy.markAvailable} waiting={copy.waiting} />
            </form>}
        </li>
      ))}</ul> : !offerings.error && !results?.error && <p>{copy.empty}</p>}
    </main>
  );
}
