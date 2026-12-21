import { traceCopy } from "../../../../../../locales/traceability";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../../../components/submit-button";
import { isLocale } from "../../../../../../locales/messages";
import { stockCopy } from "../../../../../../locales/stock";
import {identityClient,verifiedSession} from "../../../../../../server/modules/identity/client";
import { changeStock } from "../../../../../../server/modules/procurement/stock-actions";

export const dynamic = "force-dynamic";

type Lot = { id: string; listing_id: string; batch_reference: string; quantity_kg: number; best_before: string; status: "available" | "hold"; state_note: string | null; ingredient_lot_releases: { evidence_reference: string; withdrawn_at: string | null }[] };

export default async function SupplierStock({ params, searchParams }: {
  params: Promise<{ locale: string; organisationId: string }>;
  searchParams: Promise<{ stock?: string; view?: string }>;
}) {
  const { locale, organisationId } = await params;
  if (!isLocale(locale) || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(organisationId)) notFound();
  const client = await identityClient();
  const session = client?await verifiedSession(client):undefined;
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`/${locale}/auth/login`);
  const [membership, offerings, reviewerResult] = await Promise.all([
    client.from("organisation_memberships").select("role").eq("user_id", session.data.user.id).eq("organisation_id", organisationId).maybeSingle(),
    client.from("ingredient_listings").select("id,name").eq("organisation_id", organisationId).order("name"),
    client.from("ingredient_quality_reviewers").select("user_id").eq("organisation_id", organisationId),
  ]);
  if (!membership.data) notFound();

  const listings = new Map<string, string>((offerings.data ?? []).map((item) => [item.id, item.name]));
  const [results, roster] = await Promise.all([
    listings.size ? client.from("ingredient_stock_lots")
      .select("id,listing_id,batch_reference,quantity_kg,best_before,status,state_note,ingredient_listings!inner(organisation_id),ingredient_lot_releases(evidence_reference,withdrawn_at)")
      .eq("ingredient_listings.organisation_id", organisationId)
      .is("ingredient_lot_releases.withdrawn_at", null).order("best_before").order("id") : null,
    membership.data.role === "owner" ? client.rpc("organisation_roster", { target_org: organisationId }) : null,
  ]);
  const lots: Lot[] = results?.data ?? [];
  const owner = membership.data.role === "owner";
  const editor = owner || membership.data.role === "manager";
  const assigned = new Set((reviewerResult.data ?? []).map((item) => item.user_id));
  const canRelease = assigned.has(session.data.user.id);
  const copy = stockCopy[locale];
  const { stock, view } = await searchParams;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  const selectedView=view==="hold"||view==="available"||view==="expired"?view:"all";
  const visible=lots.filter(l=>selectedView==="all"||(selectedView==="expired"?l.best_before<today:l.best_before>=today&&l.status===selectedView));
  return (
    <main className="mx-auto grid max-w-3xl gap-5 px-6 py-12">
      <Link className="underline" href={`/${locale}/account/supplier/${organisationId}`}>{copy.back}</Link>
      <header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"स्टॉक और गुणवत्ता":"Inventory & quality"}</p><h1 className="text-3xl font-semibold">{copy.stock}</h1></header>{!offerings.error&&!results?.error&&<div className="dashboard-metrics">{[[copy.available,lots.filter(l=>l.status==="available"&&l.best_before>=today).length],[copy.hold,lots.filter(l=>l.status==="hold"&&l.best_before>=today).length],[copy.expired,lots.filter(l=>l.best_before<today).length]].map(([label,value])=><div className="metric-card" key={label}><p className="text-sm">{label}</p><p className="text-2xl font-semibold">{value}</p></div>)}</div>}
      <Link className="w-fit underline" href={`/${locale}/account/supplier/${organisationId}/stock/trace`}>{traceCopy[locale].title}</Link>
      {stock === "saved" && <p role="status">{copy.saved}</p>}
      {stock === "error" && <p role="alert">{copy.stockError}</p>}
      {(offerings.error || results?.error || reviewerResult.error || roster?.error) && <p role="alert">{copy.loadError}</p>}
      {owner && Boolean(roster?.data?.length) && !reviewerResult.error && (
        <section className="grid gap-3 rounded-lg border border-[var(--border)] p-4">
          <h2 className="text-xl font-semibold">{copy.quality}</h2>
          <ul className="grid gap-3">{roster?.data?.map(({ member_id, email }: { member_id: string; email: string }) => (
            <li key={member_id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-all">{email}{assigned.has(member_id) && ` · ${copy.reviewer}`}</span>
              <form action={changeStock.bind(null, locale, organisationId, "reviewer")}>
                <input type="hidden" name="reviewer" value={member_id} />
                <input type="hidden" name="enabled" value={assigned.has(member_id) ? "no" : "yes"} />
                <SubmitButton label={assigned.has(member_id) ? copy.revoke : copy.assign} waiting={copy.waiting} />
              </form>
            </li>
          ))}</ul>
        </section>
      )}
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
      <div className="directory-toolbar"><h2>{locale==="hi"?"बैच रिकॉर्ड":"Batch records"}</h2><span>{visible.length} / {lots.length}</span></div><nav className="retail-intent" aria-label={locale==="hi"?"बैच स्थिति":"Batch status"}>{(["all","available","hold","expired"] as const).map(v=><Link className="language-link" key={v} href={"?view="+v} aria-current={selectedView===v?"page":undefined}>{v==="all"?(locale==="hi"?"सभी":"All lots"):copy[v]}</Link>)}</nav>{visible.length ? <ul className="grid gap-4">{visible.map((lot) => (
        <li key={lot.id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4">
          <h2 className="font-semibold">{listings.get(lot.listing_id)} · {lot.batch_reference}</h2>
          <p>{copy.quantity} {lot.quantity_kg} · {copy.expiry} {lot.best_before}</p>
          <p>{lot.best_before < today ? copy.expired : copy[lot.status]}{lot.state_note && ` · ${lot.state_note}`}</p>
          {lot.ingredient_lot_releases[0] && <p>{copy.releasedWith} · {lot.ingredient_lot_releases[0].evidence_reference}</p>}
          {canRelease && lot.status === "hold" && lot.best_before >= today && (
            <form className="grid gap-3" action={changeStock.bind(null, locale, organisationId, "quality")}>
              <input type="hidden" name="lot" value={lot.id} />
              <label>{copy.evidence}<input className="account-input" name="evidence" minLength={3} maxLength={120} required /></label>
              <label>{copy.reason}<input className="account-input" name="note" minLength={3} maxLength={500} required /></label>
              <SubmitButton label={copy.releaseLot} waiting={copy.waiting} />
            </form>
          )}
          {owner && lot.status === "available" &&
            <form className="grid gap-3" action={changeStock.bind(null, locale, organisationId, "state")}>
              <input type="hidden" name="lot" value={lot.id} />
              <input type="hidden" name="state" value="hold" />
              <label>{copy.reason}<input className="account-input" name="note" minLength={3} maxLength={500} required /></label>
              <SubmitButton label={copy.markHold} waiting={copy.waiting} />
            </form>}
        </li>
      ))}</ul> : !offerings.error && !results?.error && <p>{copy.empty}</p>}
    </main>
  );
}
