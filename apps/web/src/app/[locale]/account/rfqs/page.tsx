import {cancelDirect} from "../../../../server/modules/procurement/direct-actions";
import {BackorderPanel,type Backorder,type ReservationEvent} from "../../../../components/backorder";
import {RepeatOrder} from "../../../../components/repeat-order";
import {SplitFulfilment,type ShipmentPart} from "../../../../components/split-fulfilment";
import {OrderCommission,type Commission} from "../../../../components/order-commission";
import {ManualUpi,type UpiRecord} from "../../../../components/manual-upi";
import {ShipmentObservations,type ShipmentObservation} from "../../../../components/shipment-observations";
import {checkoutCopy} from "../../../../locales/checkout";
import {OrderInvoice,type InvoiceRecord} from "../../../../components/order-invoice";
import {invoiceCopy} from "../../../../locales/invoices";
import { OrderCases, type OrderCase } from "../../../../components/order-cases";
import { orderCaseCopy } from "../../../../locales/order-cases";
import { acknowledgeRecall } from "../../../../server/modules/procurement/recall-actions";
import { traceCopy } from "../../../../locales/traceability";
import { OrderFulfilment, type Shipment, type Transfer } from "../../../../components/order-fulfilment";
import { fulfilmentCopy } from "../../../../locales/fulfilment";
import { changeStock } from "../../../../server/modules/procurement/stock-actions";
import { stockCopy } from "../../../../locales/stock";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../components/submit-button";
import { isLocale } from "../../../../locales/messages";
import { procurementCopy } from "../../../../locales/procurement";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";
import { changeQuote } from "../../../../server/modules/procurement/actions";

export const dynamic = "force-dynamic";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
type Request = { id: string; group_id: string | null; ingredient_name: string; buyer_id: string; supplier_id: string; status: "open" | "closed" | "accepted";
  quantity_kg: number; delivery_city: string; needed_by: string; requirements: string; accepted_revision: number | null };
type Quote = { revision: number; item_price_inr_per_kg: number; freight_inr: number; tax_inr: number;
  landed_total_inr: number; valid_through: string; terms: string };
type Alternative = { id: string; supplier_name: string; minimum_kg: number; price_inr_per_kg: number };
type Comparison = { id: string; supplier_name: string; status: Request["status"]; quote: Quote | undefined };
type Sample = { status: "requested" | "dispatched" | "approved" | "rejected"; batch_reference: string | null; evaluation: string | null };
type Allocation = { lot_id: string; batch_reference: string; best_before: string; quantity_kg: number };
type Membership = { organisation_id: string; role: string; organisations: { name: string } | { name: string }[] | null };

export default async function QuoteRequests({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ listing?: string; request?: string; status?: string; stock?: string; fulfilment?: string; caseUpdate?: string; recallUpdate?: string; invoice?: string; backorder?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const root = `/${locale}`;
  const client = await identityClient();
  const session = client?await verifiedSession(client):undefined;
  const { listing, request, status, stock, fulfilment, caseUpdate, recallUpdate, invoice, backorder } = await searchParams;
  const listingId = typeof listing === "string" && uuid.test(listing) ? listing : "";
  if (!client || !session?.data.user?.email_confirmed_at) redirect(root+"/auth/login"+(listingId?"?"+new URLSearchParams({next:root+"/account/rfqs?listing="+listingId}):""));
  const requestId = typeof request === "string" && uuid.test(request) ? request : "";
  const [memberships, requests, selected, quotes, selection, alternatives, order, sampleResult] = await Promise.all([
    client.from("organisation_memberships").select("organisation_id,role,organisations(name)").eq("user_id", session.data.user.id),
    client.from("ingredient_rfqs").select("id,ingredient_name,buyer_id,status").order("created_at", { ascending: false }).order("id").limit(50),
    requestId ? client.from("ingredient_rfqs").select("id,ingredient_name,buyer_id,supplier_id,status,quantity_kg,delivery_city,needed_by,requirements,accepted_revision,group_id").eq("id", requestId).maybeSingle() : null,
    requestId ? client.from("ingredient_quote_revisions").select("revision,item_price_inr_per_kg,freight_inr,tax_inr,landed_total_inr,valid_through,terms").eq("rfq_id", requestId).order("revision", { ascending: false }) : null,
    listingId ? client.rpc("search_ingredients", { term: "", page_number: 1, target_listing: listingId }) : null,
    listingId ? client.rpc("alternative_ingredient_suppliers", { anchor_listing: listingId }) : null,
    requestId ? client.from("ingredient_purchase_orders")
      .select("id,buyer_name,supplier_name,ingredient_name,quantity_kg,delivery_city,needed_by,landed_total_inr,issued_at,requirements,item_price_inr_per_kg,freight_inr,tax_inr,terms")
      .eq("rfq_id", requestId).maybeSingle() : null,
    requestId ? client.from("ingredient_samples").select("status,batch_reference,evaluation")
      .eq("rfq_id", requestId).maybeSingle() : null,
  ]);
  const membershipRows: Membership[] = memberships.data ?? [];
  const roles = new Map(membershipRows.map((item) => [item.organisation_id, item.role]));
  const chosen: Request | null = selected?.data ?? null;
  const otherOffers: Alternative[] = alternatives?.data ?? [];
  let comparison: Comparison[] = [];
  let comparisonError = false;
  if (chosen?.group_id && roles.has(chosen.buyer_id)) {
    const group = await client.from("ingredient_rfqs").select("id,supplier_name,status")
      .eq("group_id", chosen.group_id).order("supplier_name");
    const candidates = await Promise.all((group.data ?? []).map(async (row: Omit<Comparison, "quote">) => {
      const latest = await client.from("ingredient_quote_revisions")
        .select("revision,item_price_inr_per_kg,freight_inr,tax_inr,landed_total_inr,valid_through,terms")
        .eq("rfq_id", row.id).order("revision", { ascending: false }).limit(1).maybeSingle();
      return { row, latest };
    }));
    comparisonError = Boolean(group.error) || candidates.some(({ latest }) => Boolean(latest.error));
    comparison = candidates.map(({ row, latest }) => ({ ...row, quote: latest.data ?? undefined }));
  }
  const purchaseOrder = order?.data;
  const sample: Sample | null = sampleResult?.data ?? null;
  const [reservationResult, transferResult, shipmentResult, recallsResult, casesResult, invoiceResult] = purchaseOrder ? await Promise.all([
    client.from("ingredient_stock_reservations")
      .select("id,released_at,ingredient_stock_allocations(lot_id,batch_reference,best_before,quantity_kg)")
      .eq("order_id", purchaseOrder.id).is("released_at", null).maybeSingle(),
    client.from("ingredient_bank_transfer_reports").select("id,transfer_reference,delivery_address,status,review_note")
      .eq("order_id", purchaseOrder.id).order("reported_at", { ascending: false }).order("id").limit(1).maybeSingle(),
    client.from("ingredient_shipments").select("carrier,tracking_reference,dispatched_at,delivered_at")
      .eq("order_id", purchaseOrder.id).maybeSingle(),
    client.from("ingredient_order_recall_notices").select("recall_id,reason,affected_batches,shipment_recorded,acknowledged_at,acknowledgement_note")
      .eq("order_id", purchaseOrder.id).order("created_at", { ascending: false }),
    client.from("ingredient_order_cases").select("id,part_id,category,description,status,decision_note,refund_amount_inr,refund_reference,receipt_note")
      .eq("order_id", purchaseOrder.id).order("opened_at", { ascending: false }).order("id"),
    client.from("ingredient_invoice_records").select("invoice_number,invoice_date,document_kind,seller_gstin,buyer_gstin,hsn,place_of_supply,seller_address,buyer_address,goods_inr,freight_inr,cgst_inr,sgst_inr,igst_inr,other_tax_inr,total_inr,evidence_reference,acknowledged_at").eq("order_id",purchaseOrder.id).maybeSingle(),
  ]) : [null, null, null, null, null, null];
  const caseReviews=casesResult?.data?.length?await client.from("ingredient_case_review_events").select("id,case_id,action,note,recorded_at").in("case_id",casesResult.data.map(c=>c.id)).order("recorded_at",{ascending:false}).limit(100):null;
  const directInfo=chosen?await client.from("ingredient_rfqs").select("direct_offer_id").eq("id",chosen.id).maybeSingle():null;
  const cancellation=purchaseOrder&&directInfo?.data?.direct_offer_id?await client.from("direct_order_cancellations").select("reason,cancelled_at").eq("order_id",purchaseOrder.id).maybeSingle():null;
  const directCancelled=Boolean(cancellation?.data),directFailed=Boolean(directInfo?.error||cancellation?.error);
  const commissionResult=purchaseOrder?await client.from("ingredient_order_commissions").select("order_id,goods_inr,rate_percent,commission_inr,agreement_reference,accepted_at,accrued_at").eq("order_id",purchaseOrder.id).maybeSingle():null;
  const upiResult=purchaseOrder?await client.from("ingredient_order_upi").select("order_id,vpa,payee_name,decision").eq("order_id",purchaseOrder.id).maybeSingle():null;
  const observationsResult=purchaseOrder&&shipmentResult?.data?await client.from("ingredient_shipment_observations").select("id,part_id,event_type,observed_at,location_note,evidence_reference,note,temperature_c").eq("order_id",purchaseOrder.id).order("observed_at",{ascending:false}).limit(100):null;
  const partsResult=purchaseOrder?await client.from("ingredient_shipment_parts").select("id,quantity_kg,carrier,tracking_reference,dispatched_at,delivered_at,ingredient_shipment_part_lots(lot_id,quantity_kg)",{count:"exact"}).eq("order_id",purchaseOrder.id).order("dispatched_at").order("id"):null;
  const parts=(partsResult?.data??[]) as ShipmentPart[];
  const partsFailed=Boolean(partsResult?.error||(partsResult&&partsResult.count!==parts.length));
  const [backorderResult,backorderEvents]=purchaseOrder?await Promise.all([
    client.from("ingredient_backorders").select("expected_by,reason,decision,decision_note").eq("order_id",purchaseOrder.id).maybeSingle(),
    client.from("ingredient_backorder_reservation_events").select("id,added_kg,created_at").eq("order_id",purchaseOrder.id).order("created_at",{ascending:false}).limit(20)
  ]):[null,null];
  const backorderRecord=(backorderResult?.data??null) as Backorder|null;
  const backorderApproved=backorderRecord?.decision==="approved";
  const transfer: Transfer | null = transferResult?.data ?? null;
  const shipment: Shipment | null = shipmentResult?.data ?? null;
  const fulfilmentText = fulfilmentCopy[locale];
  const fulfilmentLoaded = !transferResult?.error && !shipmentResult?.error && !partsFailed && !backorderResult?.error && !backorderEvents?.error;
  const reservation = reservationResult?.data;
  const allocations: Allocation[] = reservation?.ingredient_stock_allocations ?? [];
  const reservedGrams=allocations.reduce((sum,a)=>sum+Math.round(a.quantity_kg*1000),0);
  const supplierEditor = Boolean(chosen && ["owner", "manager"].includes(roles.get(chosen.supplier_id) ?? ""));
  const buyerOwner = Boolean(chosen && roles.get(chosen.buyer_id) === "owner");
  const stockText = stockCopy[locale];
  const history: Quote[] = quotes?.data ?? [];
  const latest = history[0];
  const item = selection?.data?.[0] as { id: string; name: string; supplier_name: string; minimum_kg: number } | undefined;
  const copy = procurementCopy[locale];
  const editors = membershipRows.filter((row) => row.role === "owner" || row.role === "manager");
  const money = new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN", { style: "currency", currency: "INR" });
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  return (
    <main className="mx-auto grid max-w-4xl gap-6 px-6 py-12 fz-quote-workspace">
      <Link className="w-fit underline" href={`${root}/ingredients`}>{copy.catalog}</Link>
      <header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"खरीद संचालन":"Procurement operations"}</p><h1 className="text-3xl font-semibold">{copy.requests}</h1><p>{locale==="hi"?"कोटेशन, ऑर्डर और डिलीवरी प्रबंधित करें।":"Manage quotes, orders and fulfilment records."}</p></header>
      <Link className="language-link home-primary w-fit" href={root+"/account/checkout"}>{checkoutCopy[locale].title}</Link>
      {status === "saved" && <p role="status">{copy.saved}</p>}
      {invoice==="saved"&&<p role="status">{invoiceCopy[locale].saved}</p>}{invoice==="error"&&<p role="alert">{invoiceCopy[locale].error}</p>}
      {recallUpdate === "saved" && <p role="status">{traceCopy[locale].ackSaved}</p>}
      {recallUpdate === "error" && <p role="alert">{traceCopy[locale].ackError}</p>}
      {caseUpdate === "saved" && <p role="status">{orderCaseCopy[locale].saved}</p>}
      {caseUpdate === "error" && <p role="alert">{orderCaseCopy[locale].error}</p>}
      {fulfilment === "saved" && <p role="status">{fulfilmentText.saved}</p>}
      {fulfilment === "error" && <p role="alert">{fulfilmentText.error}</p>}
      {backorder==="saved"&&<p role="status">{locale==="hi"?"बैकऑर्डर रिकॉर्ड सहेजा गया।":"Backorder record saved."}</p>}{backorder==="error"&&<p role="alert">{locale==="hi"?"बैकऑर्डर अनुरोध विफल।":"Backorder request failed. Check approval, stock and permissions."}</p>}
      {stock === "saved" && <p role="status">{stockText.saved}</p>}
      {stock === "error" && <p role="alert">{stockText.stockError}</p>}
      {stock === "sample-error" && <p role="alert">{stockText.sampleError}</p>}
      {status === "failed" && <p role="alert">{copy.failed}</p>}
      {(memberships.error || requests.error || selected?.error || quotes?.error || selection?.error || alternatives?.error || order?.error || sampleResult?.error || reservationResult?.error || recallsResult?.error || casesResult?.error || !fulfilmentLoaded || comparisonError) && <p role="alert">{copy.unavailable}</p>}
      {listingId && (
        <section className="grid gap-3 rounded-lg border border-[var(--border)] p-4">
          <h2 className="text-xl font-semibold">{copy.request}</h2>
          {item ? <p>{item.name} · {item.supplier_name}</p> : <p>{copy.chooseListing}</p>}
          {item && (editors.length ? (
            <form className="grid gap-3 fz-request-form" action={changeQuote.bind(null, locale, "request")}>
              <input type="hidden" name="listing" value={item.id} />
              <input type="hidden" name="requestKey" value={randomUUID()} />
              {otherOffers.length > 0 && (
                <fieldset className="grid gap-3 rounded-lg border border-[var(--border)] p-3">
                  <legend className="px-1 font-medium">{copy.alternatives}</legend>
                  <p className="text-sm">{copy.alternativesHint}</p>
                  {otherOffers.map((offer) => (
                    <label key={offer.id} className="flex min-h-11 items-center gap-3">
                      <input type="checkbox" name="alternatives" value={offer.id} />
                      <span>{offer.supplier_name} · {offer.minimum_kg} kg · {money.format(offer.price_inr_per_kg)}/kg</span>
                    </label>
                  ))}
                </fieldset>
              )}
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
      {comparison.length > 1 && !comparisonError && (
        <section className="grid gap-3">
          <h2 className="text-xl font-semibold">{copy.compare}</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  {[copy.supplierSide, copy.landed, copy.expiry, copy.terms, copy.view].map((heading) => <th className="p-2" key={heading} scope="col">{heading}</th>)}
                </tr>
              </thead>
              <tbody>
                {comparison.map(({ id, supplier_name, status, quote }) => (
                  <tr className="border-b border-[var(--border)]" key={id}>
                    <th scope="row" className="p-2">{supplier_name}{status === "accepted" && <p>{copy.selected}</p>}</th>
                    <td className="p-2">{quote ? <>
                      <p className="font-medium">{money.format(quote.landed_total_inr)} · #{quote.revision}</p>
                      <p>{copy.price} {money.format(quote.item_price_inr_per_kg)}</p>
                      <p>{copy.freight} {money.format(quote.freight_inr)}</p>
                      <p>{copy.tax} {money.format(quote.tax_inr)}</p>
                    </> : status === "open" ? copy.noQuote : copy.states[status]}</td>
                    <td className="p-2">{quote?.valid_through}{quote && quote.valid_through < today && <p>{copy.expired}</p>}</td>
                    <td className="p-2 break-words">{quote?.terms}</td>
                    <td className="p-2"><Link className="underline" href={`${root}/account/rfqs?request=${id}`}>{copy.view}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {purchaseOrder && (
        <section className="grid gap-3 rounded-lg border border-[var(--border)] p-4">
          <h2 className="text-xl font-semibold">{copy.order}</h2>
          <p className="break-all font-mono text-sm">{purchaseOrder.id}</p>
          {recallsResult?.data?.map((notice: { recall_id: string; reason: string; affected_batches: string[]; shipment_recorded: boolean; acknowledged_at: string | null; acknowledgement_note: string | null }) => (
            <section key={notice.recall_id} role="alert" className="rounded-lg border border-[var(--border)] p-3">
              <h3 className="font-semibold">{traceCopy[locale].notice}</h3>
              <p className="break-words">{notice.reason}</p>
              <p>{notice.affected_batches.join(", ")} · {notice.shipment_recorded ? traceCopy[locale].dispatched : traceCopy[locale].reserved}</p>
              <p>{traceCopy[locale].ackWarning}</p>
              {notice.acknowledged_at ? <div><p>{traceCopy[locale].ackRecorded} · {new Intl.DateTimeFormat(locale==="hi"?"hi-IN":"en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"}).format(new Date(notice.acknowledged_at))}</p><p className="break-words">{notice.acknowledgement_note}</p></div> : <p>{traceCopy[locale].ackPending}</p>}
              {!notice.acknowledged_at && chosen && ["owner","manager"].includes(roles.get(chosen.buyer_id)??"") && <form action={acknowledgeRecall.bind(null,locale,chosen.id,purchaseOrder.id,notice.recall_id)} className="grid gap-3">
                <label>{traceCopy[locale].ackNote}<textarea className="account-input p-3" name="note" required minLength={3} maxLength={500}/></label>
                <label><input type="checkbox" name="confirmed" value="yes" required/> {traceCopy[locale].ackConfirm}</label>
                <SubmitButton label={traceCopy[locale].ack} waiting={traceCopy[locale].wait}/>
              </form>}
            </section>
          ))}
          <dl className="grid gap-2 sm:grid-cols-2">
            <div><dt>{copy.buyerSide}</dt><dd>{purchaseOrder.buyer_name}</dd></div>
            <div><dt>{copy.supplierSide}</dt><dd>{purchaseOrder.supplier_name}</dd></div>
            <div><dt>{copy.quantity}</dt><dd>{purchaseOrder.ingredient_name} · {purchaseOrder.quantity_kg} kg</dd></div>
            <div><dt>{copy.needed}</dt><dd>{purchaseOrder.needed_by} · {purchaseOrder.delivery_city}</dd></div>
            <div><dt>{copy.price}</dt><dd>{money.format(purchaseOrder.item_price_inr_per_kg)}</dd></div>
            <div><dt>{copy.freight}</dt><dd>{money.format(purchaseOrder.freight_inr)}</dd></div>
            <div><dt>{copy.tax}</dt><dd>{money.format(purchaseOrder.tax_inr)}</dd></div>
            <div><dt>{copy.landed}</dt><dd>{money.format(purchaseOrder.landed_total_inr)}</dd></div>
            <div><dt>{copy.orderDate}</dt><dd>{new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" }).format(new Date(purchaseOrder.issued_at))}</dd></div>
          </dl>
          <p className="break-words">{purchaseOrder.requirements}</p>
          <p className="break-words">{purchaseOrder.terms}</p>
          {directFailed&&<p role="alert">{copy.unavailable}</p>}
          {directCancelled?<p role="status">{locale==="hi"?"ऑर्डर रद्द":"Order cancelled"} · {cancellation?.data?.reason}</p>:chosen&&directInfo?.data?.direct_offer_id&&buyerOwner&&!directFailed&&fulfilmentLoaded&&!shipment&&(!transfer||transfer.status==="rejected")&&!invoiceResult?.data&&!invoiceResult?.error&&<form action={cancelDirect.bind(null,locale,chosen.id,purchaseOrder.id)} className="grid gap-2 rounded-lg border border-[var(--border)] p-3"><h3 className="font-semibold">{locale==="hi"?"अवैतनिक ऑर्डर रद्द करें":"Cancel unpaid direct order"}</h3><label>{locale==="hi"?"कारण":"Reason"}<textarea className="account-input" name="reason" minLength={5} maxLength={500} required/></label><label className="flex gap-2"><input type="checkbox" name="confirm" value="yes" required/>{locale==="hi"?"मैंने भुगतान नहीं भेजा है।":"I have not sent payment outside the platform."}</label><SubmitButton label={locale==="hi"?"ऑर्डर रद्द करें":"Cancel and release stock"} waiting={stockText.waiting}/></form>}
          {!directCancelled&&!directFailed&&<>
          {shipment && <p>{fulfilmentText.spent}</p>}
          <h3 className="font-semibold">{stockText.reservation}</h3>
          {!reservationResult?.error && (reservation ? (
            <ul className="grid gap-2">
              {allocations.map((allocation) => (
                <li key={allocation.lot_id}>{allocation.batch_reference} · {allocation.quantity_kg} kg · {stockText.expiry} {allocation.best_before}</li>
              ))}
            </ul>
          ) : <p>{stockText.unreserved}</p>)}
          {chosen && supplierEditor && fulfilmentLoaded && !shipment && !reservationResult?.error && (reservation || (!backorderApproved&&purchaseOrder.needed_by >= today)) && (
            <form action={changeStock.bind(null, locale, chosen.id, reservation ? "release" : "reserve")}>
              <input type="hidden" name="order" value={purchaseOrder.id} />
              <input type="hidden" name="key" value={reservation?.id ?? randomUUID()} />
              <SubmitButton label={reservation ? stockText.release : stockText.reserve} waiting={stockText.waiting} />
            </form>
          )}
          {chosen&&fulfilmentLoaded&&!reservationResult?.error&&<BackorderPanel locale={locale} request={chosen.id} order={purchaseOrder.id} record={backorderRecord} events={(backorderEvents?.data??[]) as ReservationEvent[]} quantity={purchaseOrder.quantity_kg} reserved={reservedGrams/1000} neededBy={purchaseOrder.needed_by} today={today} supplierEditor={supplierEditor&&!roles.has(chosen.buyer_id)} buyerOwner={buyerOwner&&!roles.has(chosen.supplier_id)} started={Boolean(shipment)} completed={Boolean(shipment?.delivered_at)}/>}
          {chosen && fulfilmentLoaded && (
            <>{roles.get(chosen.supplier_id)==="owner"&&<OrderCommission locale={locale} request={chosen.id} order={purchaseOrder.id} record={(commissionResult?.data??null) as Commission|null} canAccept={!roles.has(chosen.buyer_id)&&transfer?.status!=="confirmed"} failed={Boolean(commissionResult?.error)}/>}<ManualUpi locale={locale} request={chosen.id} order={purchaseOrder.id} record={(upiResult?.data??null) as UpiRecord|null} supplierOwner={roles.get(chosen.supplier_id)==="owner"&&!roles.has(chosen.buyer_id)} canPropose={!transfer&&!shipment} failed={Boolean(upiResult?.error)}/><OrderFulfilment locale={locale} request={chosen.id} order={purchaseOrder.id} transfer={transfer} shipment={shipment}
              buyerOwner={buyerOwner} supplierOwner={roles.get(chosen.supplier_id) === "owner"}
              supplierEditor={supplierEditor} hasReservation={Boolean(reservation)&&reservedGrams===Math.round(purchaseOrder.quantity_kg*1000)} split={parts.length>0||backorderApproved} />{(!shipment||parts.length>0)&&<SplitFulfilment locale={locale} request={chosen.id} order={purchaseOrder.id} totalKg={purchaseOrder.quantity_kg} reservedKg={reservedGrams/1000} backorder={backorderApproved} parts={parts} allocations={allocations} canDispatch={supplierEditor&&!roles.has(chosen.buyer_id)&&Boolean(reservation)&&transfer?.status==="confirmed"&&!shipment?.delivered_at} canReceive={buyerOwner&&!roles.has(chosen.supplier_id)} observations={(observationsResult?.data??[]) as ShipmentObservation[]} observationsFailed={Boolean(observationsResult?.error)} canObserve={supplierEditor&&!roles.has(chosen.buyer_id)}/>} {shipment&&(!parts.length||Boolean(observationsResult?.data?.some(o=>!o.part_id)))&&<ShipmentObservations locale={locale} request={chosen.id} order={purchaseOrder.id} observations={(observationsResult?.data??[]).filter(o=>!o.part_id) as ShipmentObservation[]} editable={!parts.length&&supplierEditor&&!roles.has(chosen.buyer_id)&&!shipment.delivered_at} failed={Boolean(observationsResult?.error)}/>}</>
          )}
          {chosen&&["owner","manager"].includes(roles.get(chosen.buyer_id)??"")&&!roles.has(chosen.supplier_id)&&<RepeatOrder locale={locale} request={chosen.id} quantity={purchaseOrder.quantity_kg} city={purchaseOrder.delivery_city} requirements={purchaseOrder.requirements} today={today}/>}
          {chosen&&<OrderInvoice locale={locale} request={chosen.id} order={purchaseOrder.id} record={(invoiceResult?.data??null) as InvoiceRecord|null} failed={Boolean(invoiceResult?.error)} supplierOwner={roles.get(chosen.supplier_id)==="owner"&&!roles.has(chosen.buyer_id)} buyerEditor={["owner","manager"].includes(roles.get(chosen.buyer_id)??"")&&!roles.has(chosen.supplier_id)} today={today} tax={purchaseOrder.tax_inr} total={purchaseOrder.landed_total_inr}/>}
          </>}
          {chosen && !casesResult?.error && !partsFailed && (
            <OrderCases locale={locale} request={chosen.id} order={purchaseOrder.id} cases={(casesResult?.data ?? []) as OrderCase[]} parts={parts} reviews={caseReviews?.data??[]} reviewsFailed={Boolean(caseReviews?.error)}
              buyerOwner={buyerOwner} supplierOwner={roles.get(chosen.supplier_id) === "owner"}
              hasShipment={Boolean(shipment)} hasRecall={Boolean(recallsResult?.data?.length)} paid={transfer?.status === "confirmed"} />
          )}
        </section>
      )}
      {chosen && (
        <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4">
          <h2 className="text-xl font-semibold">{chosen.ingredient_name}</h2>
          <p>{copy.states[chosen.status]} · {chosen.quantity_kg} kg · {chosen.delivery_city} · {chosen.needed_by}</p>
          <p className="break-words">{chosen.requirements}</p>
          {!sampleResult?.error && (sample || chosen.status === "open" && buyerOwner) && (
            <div className="grid gap-3 rounded-lg border border-[var(--border)] p-3">
              <h3 className="font-semibold">{stockText.samples}</h3>
              {sample && <p>{stockText.labels[sample.status]}{sample.batch_reference && ` · ${sample.batch_reference}`}</p>}
              {sample?.evaluation && <p className="break-words">{sample.evaluation}</p>}
              {chosen.status === "open" && sample && sample.status !== "approved" && <p>{stockText.sampleGate}</p>}
              {chosen.status === "open" && !sample && buyerOwner && (
                <form action={changeStock.bind(null, locale, chosen.id, "sample")}>
                  <input type="hidden" name="transition" value="requested" />
                  <SubmitButton label={stockText.request} waiting={stockText.waiting} />
                </form>
              )}
              {chosen.status === "open" && sample?.status === "requested" && supplierEditor && (
                <form className="grid gap-3" action={changeStock.bind(null, locale, chosen.id, "sample")}>
                  <input type="hidden" name="transition" value="dispatched" />
                  <label>{stockText.batch}<input className="account-input" name="detail" minLength={2} maxLength={80} required /></label>
                  <SubmitButton label={stockText.dispatch} waiting={stockText.waiting} />
                </form>
              )}
              {chosen.status === "open" && sample?.status === "dispatched" && buyerOwner && (
                <form className="grid gap-3" action={changeStock.bind(null, locale, chosen.id, "sample")}>
                  <label>{stockText.decision}<select className="account-input" name="transition" defaultValue="" required>
                    <option value="" disabled>—</option>
                    <option value="approved">{stockText.labels.approved}</option>
                    <option value="rejected">{stockText.labels.rejected}</option>
                  </select></label>
                  <label>{stockText.evaluation}<textarea className="account-input p-3" name="detail" minLength={3} maxLength={500} required /></label>
                  <SubmitButton label={stockText.evaluate} waiting={stockText.waiting} />
                </form>
              )}
            </div>
          )}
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
              {latest && latest.valid_through >= today && !sampleResult?.error && (!sample || sample.status === "approved") && <form action={changeQuote.bind(null, locale, "accept")}>
                <input type="hidden" name="request" value={chosen.id} />
                <input type="hidden" name="revision" value={latest.revision} />
                <SubmitButton label={copy.issue} waiting={copy.waiting} />
              </form>}
              <form action={changeQuote.bind(null, locale, "close")}>
                <input type="hidden" name="request" value={chosen.id} />
                <SubmitButton label={copy.close} waiting={copy.waiting} />
              </form>
            </div>
          )}
          {chosen.status === "accepted" && !purchaseOrder && !order?.error && latest &&
            latest.revision === chosen.accepted_revision && latest.valid_through >= today && roles.get(chosen.buyer_id) === "owner" && (
              <form action={changeQuote.bind(null, locale, "accept")}>
                <input type="hidden" name="request" value={chosen.id} />
                <input type="hidden" name="revision" value={latest.revision} />
                <SubmitButton label={copy.issueExisting} waiting={copy.waiting} />
              </form>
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
