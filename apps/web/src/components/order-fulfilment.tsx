import { randomUUID } from "node:crypto";
import { SubmitButton } from "./submit-button";
import { fulfilmentCopy } from "../locales/fulfilment";
import type { Locale } from "../locales/messages";
import { changeFulfilment } from "../server/modules/procurement/fulfilment-actions";

export type Transfer = { id: string; transfer_reference: string; delivery_address: string; status: "pending" | "confirmed" | "rejected"; review_note: string | null };
export type Shipment = { carrier: string; tracking_reference: string; dispatched_at: string; delivered_at: string | null };

export function OrderFulfilment({ locale, request, order, transfer, shipment, buyerOwner, supplierOwner, supplierEditor, hasReservation, split = false }: {
  locale: Locale; request: string; order: string; transfer: Transfer | null; shipment: Shipment | null;
  buyerOwner: boolean; supplierOwner: boolean; supplierEditor: boolean; hasReservation: boolean; split?: boolean;
}) {
  const copy = fulfilmentCopy[locale];
  const action = changeFulfilment.bind(null, locale, request, order);
  const date = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" });

  return (
    <section className="grid gap-3 border-t border-[var(--border)] pt-4">
      <h3 className="font-semibold">{copy.heading}</h3>
      {transfer ? (
        <>
          <p>{copy[transfer.status]} · <span className="break-all">{transfer.transfer_reference}</span></p>
          <p className="whitespace-pre-line break-words">{copy.address} · {transfer.delivery_address}</p>
          {transfer.review_note && <p className="break-words">{transfer.review_note}</p>}
        </>
      ) : <p>{copy.noPayment}</p>}
      {buyerOwner && (!transfer || transfer.status === "rejected") && (
        <form className="grid gap-3" action={action.bind(null, "report")}>
          <input type="hidden" name="key" value={randomUUID()} />
          <p>{copy.reportHelp}</p>
          <label>{copy.reference}<input className="account-input" name="reference" minLength={6} maxLength={80} required /></label>
          <label>{copy.address}<textarea className="account-input p-3" name="address" minLength={10} maxLength={500} defaultValue={transfer?.delivery_address} required /></label>
          <SubmitButton label={copy.report} waiting={copy.waiting} />
        </form>
      )}
      {supplierOwner && transfer?.status === "pending" && (
        <form className="grid gap-3" action={action.bind(null, "review")}>
          <input type="hidden" name="report" value={transfer.id} />
          <p>{copy.checkHelp}</p>
          <label>{copy.decision}<select className="account-input" name="decision" defaultValue="" required>
            <option value="" disabled>{copy.choose}</option>
            <option value="confirmed">{copy.confirmed}</option>
            <option value="rejected">{copy.rejected}</option>
          </select></label>
          <label>{copy.credit}<input type="number" className="account-input" name="credit" min="0.01" step="0.01" /></label>
          <label>{copy.note}<textarea className="account-input p-3" name="note" minLength={3} maxLength={500} required /></label>
          <SubmitButton label={copy.check} waiting={copy.waiting} />
        </form>
      )}
      {split ? <p>{locale==="hi"?"अलग-अलग शिपमेंट नीचे देखें।":"See the individual shipment records below."}</p> : shipment ? (
        <>
          <p>{copy.sent} · {date.format(new Date(shipment.dispatched_at))} · {shipment.carrier} · <span className="break-all">{shipment.tracking_reference}</span></p>
          {shipment.delivered_at ? <p>{copy.delivered} · {date.format(new Date(shipment.delivered_at))}</p> : buyerOwner && (
            <form action={action.bind(null, "receive")}><SubmitButton label={copy.receive} waiting={copy.waiting} /></form>
          )}
        </>
      ) : supplierEditor && (hasReservation && transfer?.status === "confirmed" ? (
        <form className="grid gap-3" action={action.bind(null, "dispatch")}>
          <label>{copy.carrier}<input className="account-input" name="carrier" minLength={2} maxLength={120} required /></label>
          <label>{copy.tracking}<input className="account-input" name="tracking" minLength={3} maxLength={120} required /></label>
          <SubmitButton label={copy.dispatch} waiting={copy.waiting} />
        </form>
      ) : <p>{copy.blocked}</p>)}
    </section>
  );
}
