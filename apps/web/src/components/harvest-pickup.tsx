import { randomUUID } from "node:crypto";
import { SubmitButton } from "./submit-button";
import { collectionCopy } from "../locales/collections";
import type { Locale } from "../locales/messages";
import { updateCollection } from "../server/modules/sourcing/collection-actions";

export type Centre = { id: string; organisation_id: string; name: string; address: string; closed_at: string | null };
export type Pickup = { id: string; enquiry_id: string; status: "proposed" | "confirmed" | "weighed" | "accepted" | "rejected" | "cancelled";
  centre_name: string; centre_address: string; pickup_on: string; planned_kg: number; gross_kg: number | null;
  tare_kg: number | null; net_kg: number | null; weighment_reference: string | null; receipt_note: string | null; cancellation_note: string | null };

export function HarvestPickup({ locale, enquiry, centres, pickups, supplierEditor, buyerEditor, canPropose, today, deadline }: {
  locale: Locale; enquiry: string; centres: Centre[]; pickups: Pickup[]; supplierEditor: boolean;
  buyerEditor: boolean; canPropose: boolean; today: string; deadline: string;
}) {
  const copy = collectionCopy[locale];
  const action = updateCollection.bind(null, locale);
  const current = pickups.find((pickup) => pickup.status !== "cancelled");
  if (!pickups.length && !(canPropose && centres.length)) return null;

  return (
    <section className="grid gap-3 border-t border-[var(--border)] pt-3">
      <h4 className="font-semibold">{copy.pickup}</h4>
      <p className="text-sm">{copy.pickupHelp}</p>
      {pickups.map((pickup) => (
        <div className="grid gap-2" key={pickup.id}>
          <p>{copy[pickup.status]} · {pickup.pickup_on} · {pickup.centre_name}</p>
          <p className="whitespace-pre-line break-words">{pickup.centre_address}</p>
          <p>{copy.plan} {pickup.planned_kg}</p>
          {pickup.net_kg !== null && <p>{copy.gross} {pickup.gross_kg} · {copy.tare} {pickup.tare_kg} · {copy.net} {pickup.net_kg} · {pickup.weighment_reference}</p>}
          {pickup.receipt_note && <p className="break-words">{pickup.receipt_note}</p>}
          {pickup.cancellation_note && <p className="break-words">{pickup.cancellation_note}</p>}
          {buyerEditor && pickup.status === "proposed" && pickup.pickup_on >= today && (
            <form action={action.bind(null, "advance")}>
              <input type="hidden" name="pickup" value={pickup.id} /><input type="hidden" name="operation" value="confirmed" />
              <SubmitButton label={copy.confirm} waiting={copy.waiting} />
            </form>
          )}
          {(buyerEditor || supplierEditor) && (pickup.status === "proposed" || pickup.status === "confirmed") && (
            <form className="grid gap-3" action={action.bind(null, "advance")}>
              <input type="hidden" name="pickup" value={pickup.id} /><input type="hidden" name="operation" value="cancelled" />
              <label>{copy.reason}<input className="account-input" name="evidence" minLength={3} maxLength={500} required /></label>
              <SubmitButton label={copy.cancel} waiting={copy.waiting} />
            </form>
          )}
          {supplierEditor && pickup.status === "confirmed" && pickup.pickup_on <= today && (
            <form className="grid gap-3" action={action.bind(null, "advance")}>
              <input type="hidden" name="pickup" value={pickup.id} /><input type="hidden" name="operation" value="weighed" />
              <label>{copy.gross}<input className="account-input" name="gross" type="number" min="0.001" step="0.001" required /></label>
              <label>{copy.tare}<input className="account-input" name="tare" type="number" min="0" step="0.001" required /></label>
              <label>{copy.reference}<input className="account-input" name="evidence" minLength={3} maxLength={120} required /></label>
              <SubmitButton label={copy.weigh} waiting={copy.waiting} />
            </form>
          )}
          {buyerEditor && pickup.status === "weighed" && (
            <form className="grid gap-3" action={action.bind(null, "advance")}>
              <input type="hidden" name="pickup" value={pickup.id} />
              <label>{copy.decision}<select className="account-input" name="operation" defaultValue="" required>
                <option value="" disabled>—</option><option value="accepted">{copy.accepted}</option><option value="rejected">{copy.rejected}</option>
              </select></label>
              <label>{copy.receiptNote}<textarea className="account-input p-3" name="evidence" minLength={3} maxLength={500} required /></label>
              <SubmitButton label={copy.receive} waiting={copy.waiting} />
            </form>
          )}
        </div>
      ))}
      {!current && canPropose && centres.length > 0 && today <= deadline && (
        <form className="grid gap-3" action={action.bind(null, "propose")}>
          <input type="hidden" name="enquiry" value={enquiry} /><input type="hidden" name="key" value={randomUUID()} />
          <label>{copy.centres}<select className="account-input" name="centre" required>
            {centres.map((centre) => <option key={centre.id} value={centre.id}>{centre.name}</option>)}
          </select></label>
          <label>{copy.day}<input className="account-input" name="pickupOn" type="date" min={today} max={deadline} required /></label>
          <SubmitButton label={copy.propose} waiting={copy.waiting} />
        </form>
      )}
    </section>
  );
}
