import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../components/submit-button";
import { isLocale } from "../../../../locales/messages";
import { procurementCopy } from "../../../../locales/procurement";
import { identityClient } from "../../../../server/modules/identity/client";
import { changeQuote } from "../../../../server/modules/procurement/actions";

export const dynamic = "force-dynamic";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
type Request = { id: string; ingredient_name: string; buyer_id: string; supplier_id: string; status: "open" | "closed" | "accepted";
  quantity_kg: number; delivery_city: string; needed_by: string; requirements: string; accepted_revision: number | null };
type Quote = { revision: number; item_price_inr_per_kg: number; freight_inr: number; tax_inr: number;
  landed_total_inr: number; valid_through: string; terms: string };
type Membership = { organisation_id: string; role: string; organisations: { name: string } | { name: string }[] | null };

export default async function QuoteRequests({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ listing?: string; request?: string; status?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const root = `/${locale}`;
  const client = await identityClient();
  const session = await client?.auth.getUser();
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`${root}/auth/login`);
  const { listing, request, status } = await searchParams;
  const listingId = typeof listing === "string" && uuid.test(listing) ? listing : "";
  const requestId = typeof request === "string" && uuid.test(request) ? request : "";
  const [memberships, requests, selected, quotes, selection] = await Promise.all([
    client.from("organisation_memberships").select("organisation_id,role,organisations(name)").eq("user_id", session.data.user.id),
    client.from("ingredient_rfqs").select("id,ingredient_name,buyer_id,status").order("created_at", { ascending: false }).order("id").limit(50),
    requestId ? client.from("ingredient_rfqs").select("id,ingredient_name,buyer_id,supplier_id,status,quantity_kg,delivery_city,needed_by,requirements,accepted_revision").eq("id", requestId).maybeSingle() : null,
    requestId ? client.from("ingredient_quote_revisions").select("revision,item_price_inr_per_kg,freight_inr,tax_inr,landed_total_inr,valid_through,terms").eq("rfq_id", requestId).order("revision", { ascending: false }) : null,
    listingId ? client.rpc("search_ingredients", { term: "", page_number: 1, target_listing: listingId }) : null,
  ]);
  const membershipRows: Membership[] = memberships.data ?? [];
  const roles = new Map(membershipRows.map((item) => [item.organisation_id, item.role]));
  const chosen: Request | null = selected?.data ?? null;
  const history: Quote[] = quotes?.data ?? [];
  const latest = history[0];
  const item = selection?.data?.[0] as { id: string; name: string; supplier_name: string; minimum_kg: number } | undefined;
  const copy = procurementCopy[locale];
  const editors = membershipRows.filter((row) => row.role === "owner" || row.role === "manager");
  const money = new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN", { style: "currency", currency: "INR" });
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  return (
    <main className="mx-auto grid max-w-4xl gap-6 px-6 py-12">
      <Link className="w-fit underline" href={`${root}/ingredients`}>{copy.catalog}</Link>
      <h1 className="text-3xl font-semibold">{copy.requests}</h1>
      {status === "saved" && <p role="status">{copy.saved}</p>}
      {status === "failed" && <p role="alert">{copy.failed}</p>}
      {(memberships.error || requests.error || selected?.error || quotes?.error || selection?.error) && <p role="alert">{copy.unavailable}</p>}
      {listingId && (
        <section className="grid gap-3 rounded-lg border border-[var(--border)] p-4">
          <h2 className="text-xl font-semibold">{copy.request}</h2>
          {item ? <p>{item.name} · {item.supplier_name}</p> : <p>{copy.chooseListing}</p>}
          {item && (editors.length ? (
            <form className="grid gap-3" action={changeQuote.bind(null, locale, "request")}>
              <input type="hidden" name="listing" value={item.id} />
              <label>{copy.buyer}
                <select className="account-input" name="buyer" required>
                  {editors.map((row) => {
                    const organisation = Array.isArray(row.organisations) ? row.organisations[0] : row.organisations;
                    return <option key={row.organisation_id} value={row.organisation_id}>{organisation?.name ?? row.organisation_id}</option>;
                  })}
                </select>
              </label>
              <label>{copy.quantity}<input className="account-input" name="quantity" type="number" min={item.minimum_kg} step="0.001" required /></label>
              <label>{copy.city}<input className="account-input" name="city" minLength={2} maxLength={80} required /></label>
              <label>{copy.needed}<input className="account-input" name="needed" type="date" min={today} required /></label>
              <label>{copy.requirements}<textarea className="account-input p-3" name="details" minLength={5} maxLength={1000} required /></label>
              <SubmitButton label={copy.send} waiting={copy.waiting} />
            </form>
          ) : <p>{copy.noBuyer}</p>)}
        </section>
      )}
      {requestId && !chosen && !selected?.error && <p role="status">{copy.unavailable}</p>}
      {chosen && (
        <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4">
          <h2 className="text-xl font-semibold">{chosen.ingredient_name}</h2>
          <p>{copy.states[chosen.status]} · {chosen.quantity_kg} kg · {chosen.delivery_city} · {chosen.needed_by}</p>
          <p className="break-words">{chosen.requirements}</p>
          <h3 className="font-semibold">{copy.history}</h3>
          {!quotes?.error && (history.length ? <ol className="grid gap-3">
            {history.map((quote) => <li key={quote.revision} className="rounded-lg border border-[var(--border)] p-3">
              <p className="font-semibold">#{quote.revision} · {copy.landed} {money.format(quote.landed_total_inr)}
                {chosen.accepted_revision === quote.revision && ` · ${copy.states.accepted}`}</p>
              <p>{copy.price} {money.format(quote.item_price_inr_per_kg)} · {copy.freight} {money.format(quote.freight_inr)} · {copy.tax} {money.format(quote.tax_inr)}</p>
              <p>{copy.expiry} · {quote.valid_through}</p>
              <p className="break-words">{quote.terms}</p>
            </li>)}
          </ol> : <p>{copy.noQuotes}</p>)}
          {chosen.status === "open" && roles.get(chosen.buyer_id) === "owner" && (
            <div className="flex flex-wrap gap-3">
              {latest && latest.valid_through >= today && <form action={changeQuote.bind(null, locale, "accept")}>
                <input type="hidden" name="request" value={chosen.id} />
                <input type="hidden" name="revision" value={latest.revision} />
                <SubmitButton label={copy.accept} waiting={copy.waiting} />
              </form>}
              <form action={changeQuote.bind(null, locale, "close")}>
                <input type="hidden" name="request" value={chosen.id} />
                <SubmitButton label={copy.close} waiting={copy.waiting} />
              </form>
            </div>
          )}
          {chosen.status === "open" && chosen.needed_by >= today && ["owner", "manager"].includes(roles.get(chosen.supplier_id) ?? "") && (
            <form className="grid gap-3" action={changeQuote.bind(null, locale, "revise")}>
              <input type="hidden" name="request" value={chosen.id} />
              <label>{copy.price}<input className="account-input" name="price" type="number" step="0.01" min="0.01" required /></label>
              <label>{copy.freight}<input className="account-input" name="freight" type="number" step="0.01" min="0" defaultValue="0" required /></label>
              <label>{copy.tax}<input className="account-input" name="tax" type="number" step="0.01" min="0" defaultValue="0" required /></label>
              <label>{copy.expiry}<input className="account-input" name="expiry" type="date" min={today} max={chosen.needed_by} required /></label>
              <label>{copy.terms}<textarea className="account-input p-3" name="terms" minLength={3} maxLength={1000} required /></label>
              <SubmitButton label={copy.quote} waiting={copy.waiting} />
            </form>
          )}
        </section>
      )}
      {requests.data?.length ? <ul className="grid gap-3">
        {requests.data.map((row: Pick<Request, "id" | "ingredient_name" | "buyer_id" | "status">) => (
          <li key={row.id} className="rounded-lg border border-[var(--border)] p-3">
            <Link className="underline" href={`${root}/account/rfqs?request=${row.id}`}>{row.ingredient_name}</Link>
            <p>{roles.has(row.buyer_id) ? copy.buyerSide : copy.supplierSide} · {copy.states[row.status]}</p>
          </li>
        ))}
      </ul> : !requests.error && <p>{copy.empty}</p>}
    </main>
  );
}
