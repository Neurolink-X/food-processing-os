import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../../../../components/submit-button";
import { isLocale } from "../../../../../../../locales/messages";
import { traceCopy } from "../../../../../../../locales/traceability";
import {identityClient,verifiedSession} from "../../../../../../../server/modules/identity/client";
import { updateTrace } from "../../../../../../../server/modules/procurement/trace-actions";

export const dynamic = "force-dynamic";

type Lot = {
  id: string; batch_reference: string; quantity_kg: number; processed_kg: number;
  status: "available" | "hold"; best_before: string;
  ingredient_farm_intakes: { grower_name: string; origin_place: string; source_reference: string; received_on: string } | null;
  ingredient_processing_runs: { process_note: string } | null;
  ingredient_recalled_lots: { recall_id: string }[];
};
type Edge = { id: string; name: string; amount: number };

function firstRelation<T>(relation: T | T[] | null | undefined) {
  return Array.isArray(relation) ? relation[0] ?? null : relation ?? null;
}

export default async function Traceability({ params, searchParams }: {
  params: Promise<{ locale: string; organisationId: string }>;
  searchParams: Promise<{ lot?: string; status?: string }>;
}) {
  const { locale, organisationId } = await params;
  if (!isLocale(locale) || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(organisationId)) notFound();
  const root = `/${locale}/account/supplier/${organisationId}/stock`;
  const client = await identityClient();
  const session = client?await verifiedSession(client):undefined;
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`/${locale}/auth/login`);
  const [membership, listings, inventory] = await Promise.all([
    client.from("organisation_memberships").select("role").eq("user_id", session.data.user.id).eq("organisation_id", organisationId).maybeSingle(),
    client.from("ingredient_listings").select("id,name").eq("organisation_id", organisationId).order("name"),
    client.from("ingredient_stock_lots").select(
      "id,batch_reference,quantity_kg,processed_kg,status,best_before,ingredient_listings!inner(organisation_id),ingredient_farm_intakes(grower_name,origin_place,source_reference,received_on),ingredient_processing_runs(process_note),ingredient_recalled_lots(recall_id)",
    ).eq("ingredient_listings.organisation_id", organisationId).order("created_at", { ascending: false }),
  ]);
  if (!membership.data) notFound();

  const { lot, status } = await searchParams;
  const rows: Lot[] = (inventory.data ?? []).map((row) => ({
    ...row,
    ingredient_farm_intakes: firstRelation(row.ingredient_farm_intakes),
    ingredient_processing_runs: firstRelation(row.ingredient_processing_runs),
  }));
  const current = rows.find((row) => row.id === lot);
  const owner = membership.data.role === "owner";
  const editor = owner || membership.data.role === "manager";
  const copy = traceCopy[locale];
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const eligible = rows.filter((row) => row.status === "available" && row.best_before >= today && row.quantity_kg > row.processed_kg
    && (row.ingredient_farm_intakes || row.ingredient_processing_runs));
  const recallIds = (current?.ingredient_recalled_lots ?? []).map((recall) => recall.recall_id);
  const [parentResult, childResult, impactResult] = current ? await Promise.all([
    client.from("ingredient_processing_inputs").select("input_lot_id,amount_kg,ingredient_stock_lots(batch_reference)")
      .eq("output_lot_id", current.id),
    client.from("ingredient_processing_inputs").select("output_lot_id,amount_kg,ingredient_processing_runs(ingredient_stock_lots(batch_reference))")
      .eq("input_lot_id", current.id),
    recallIds.length ? client.from("ingredient_order_recall_notices").select("recall_id,order_id,affected_batches,shipment_recorded,ingredient_purchase_orders(rfq_id)").in("recall_id", recallIds) : null,
  ]) : [null, null, null];
  const parents: Edge[] = (parentResult?.data ?? []).map((edge) => ({
    id: edge.input_lot_id, amount: edge.amount_kg, name: firstRelation(edge.ingredient_stock_lots)?.batch_reference ?? edge.input_lot_id,
  }));
  const children: Edge[] = (childResult?.data ?? []).map((edge) => ({
    id: edge.output_lot_id, amount: edge.amount_kg, name: firstRelation(firstRelation(edge.ingredient_processing_runs)?.ingredient_stock_lots)?.batch_reference ?? edge.output_lot_id,
  }));
  const action = updateTrace.bind(null, locale, organisationId);
  const failed = listings.error || inventory.error || parentResult?.error || childResult?.error || impactResult?.error;
  const origin = current?.ingredient_farm_intakes;
  const run = current?.ingredient_processing_runs;

  return (
    <main className="mx-auto grid max-w-4xl gap-5 px-6 py-12">
      <Link className="w-fit underline" href={root}>{copy.back}</Link>
      <h1 className="text-3xl font-semibold">{copy.title}</h1>
      {status === "saved" && <p role="status">{copy.saved}</p>}
      {status === "error" && <p role="alert">{copy.error}</p>}
      {failed && <p role="alert">{copy.loadError}</p>}
      {rows.length > 0 && <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="grid gap-2">{copy.lot}<select name="lot" className="account-input" defaultValue={current?.id ?? rows[0].id}>
          {rows.map((row) => <option key={row.id} value={row.id}>{row.batch_reference}</option>)}
        </select></label>
        <button type="submit" className="language-link">{copy.open}</button>
      </form>}
      {current && <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4">
        <h2 className="text-xl font-semibold">{current.batch_reference}</h2>
        {recallIds.length > 0 && <p role="status">{copy.recalled}</p>}
        <p>{copy.used} · {current.processed_kg} kg</p>
        {origin && <p>{copy.origin} · {origin.grower_name} · {origin.origin_place} · {origin.source_reference} · {origin.received_on}</p>}
        {run && <p className="break-words">{copy.note} · {run.process_note}</p>}
        {!origin && !run && <p>{copy.standalone}</p>}
        {([{ label: copy.sourceLots, edges: parents }, { label: copy.downstream, edges: children }]).map(({ label, edges }) => (
          edges.length > 0 && <div key={label}>
            <h3 className="font-semibold">{label}</h3>
            <ul>{edges.map((edge) => <li key={edge.id}><Link className="underline" href={`?lot=${edge.id}`}>{edge.name}</Link> · {edge.amount} kg</li>)}</ul>
          </div>
        ))}
        {editor && !origin && !run && recallIds.length === 0 && <form className="grid gap-3" action={action.bind(null, "intake")}>
          <input type="hidden" name="lot" value={current.id} />
          <h3 className="font-semibold">{copy.origin}</h3>
          {([["grower", copy.grower], ["place", copy.place], ["reference", copy.reference]]).map(([name, label]) => (
            <label key={name}>{label}<input className="account-input" name={name} minLength={2} maxLength={120} required /></label>
          ))}
          <label>{copy.received}<input className="account-input" name="received" type="date" max={today} required /></label>
          <SubmitButton label={copy.save} waiting={copy.wait} />
        </form>}
        {owner && recallIds.length === 0 && <form className="grid gap-3 border-t border-[var(--border)] pt-3" action={action.bind(null, "recall")}>
          <input type="hidden" name="lot" value={current.id} />
          <p>{copy.warning}</p>
          <label>{copy.reason}<textarea className="account-input p-3" name="reason" minLength={3} maxLength={500} required /></label>
          <SubmitButton label={copy.recall} waiting={copy.wait} />
        </form>}
        {Boolean(impactResult?.data?.length) && <div>
          <h3 className="font-semibold">{copy.recalledOrders}</h3>
          <ul className="grid gap-2">{impactResult?.data?.map((row) => {
            const request = firstRelation(row.ingredient_purchase_orders)?.rfq_id;
            return (
              <li key={`${row.recall_id}/${row.order_id}`} className="break-all">
                {request ? <Link className="underline" href={`/${locale}/account/rfqs?request=${request}`}>{row.order_id}</Link> : row.order_id}
                {" · "}{row.affected_batches.join(", ")} · {row.shipment_recorded ? copy.dispatched : copy.reserved}
              </li>
            );
          })}</ul>
        </div>}
      </section>}
      {editor && eligible.length > 0 && Boolean(listings.data?.length) && (
        <form className="grid gap-3 rounded-lg border border-[var(--border)] p-4" action={action.bind(null, "processing")}>
          <h2 className="text-xl font-semibold">{copy.processing}</h2>
          <label>{copy.listing}<select name="listing" className="account-input" required>
            {listings.data?.map((listing) => <option key={listing.id} value={listing.id}>{listing.name}</option>)}
          </select></label>
          <label>{copy.batch}<input className="account-input" name="batch" minLength={2} maxLength={80} required /></label>
          <label>{copy.quantity}<input className="account-input" name="quantity" type="number" min="0.001" step="0.001" required /></label>
          <label>{copy.expiry}<input className="account-input" name="expiry" type="date" min={today} required /></label>
          <label>{copy.note}<textarea className="account-input p-3" name="note" minLength={3} maxLength={500} required /></label>
          <fieldset className="grid gap-3">
            <legend className="font-semibold">{copy.inputs}</legend>
            <p>{copy.inputNote}</p>
            {eligible.map((row) => (
              <label key={row.id}>{row.batch_reference}<input className="account-input" name={`input:${row.id}`} type="number" min="0.001" step="0.001" /></label>
            ))}
          </fieldset>
          <SubmitButton label={copy.processing} waiting={copy.wait} />
        </form>
      )}
    </main>
  );
}
