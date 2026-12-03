import { randomUUID } from "node:crypto";
import { SubmitButton } from "./submit-button";
import { orderCaseCopy, orderCaseKinds } from "../locales/order-cases";
import type { Locale } from "../locales/messages";
import { updateOrderCase } from "../server/modules/procurement/order-case-actions";

export type OrderCase = {
  id: string;
  part_id: string | null;
  category: (typeof orderCaseKinds)[number];
  description: string;
  status: keyof typeof orderCaseCopy.en.states;
  decision_note: string | null;
  refund_amount_inr: number | null;
  refund_reference: string | null;
  receipt_note: string | null;
};

export function OrderCases({ locale, request, order, cases, buyerOwner, supplierOwner, hasShipment, hasRecall, paid, parts, reviews, reviewsFailed }: {
  locale: Locale; request: string; order: string; cases: OrderCase[]; buyerOwner: boolean; supplierOwner: boolean;
  hasShipment: boolean; hasRecall: boolean; paid: boolean; parts:{id:string;tracking_reference:string;quantity_kg:number}[]; reviews:{id:string;case_id:string;action:string;note:string;recorded_at:string}[]; reviewsFailed:boolean;
}) {
  const copy = orderCaseCopy[locale];
  const open = updateOrderCase.bind(null, locale, request, order, "open");
  const advance = updateOrderCase.bind(null, locale, request, order, "advance");
  const currency = new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN", { style: "currency", currency: "INR" });
  const kinds = orderCaseKinds.filter((kind) => {
    if (kind === "recall") return hasRecall;
    if (kind === "damage" || kind === "short_delivery") return hasShipment;
    return true;
  });

  return (
    <section className="grid gap-4 border-t border-[var(--border)] pt-4">
      <h3 className="text-lg font-semibold">{copy.title}</h3>
      {reviewsFailed&&<p role="alert">{locale==="hi"?"समीक्षा रिकॉर्ड उपलब्ध नहीं।":"Review history unavailable."}</p>}
      {buyerOwner && (
        <form className="grid gap-3" action={open}>
          <input type="hidden" name="key" value={randomUUID()} />
          <label>{copy.category}<select className="account-input" name="category" required>
            {kinds.map((kind) => <option key={kind} value={kind}>{copy.kinds[kind]}</option>)}
          </select></label>
          {parts.length>0&&<label>{locale==="hi"?"प्रभावित शिपमेंट":"Affected shipment"}<select className="account-input" name="part" defaultValue=""><option value="">{locale==="hi"?"पूरे ऑर्डर की समस्या":"Order-wide issue"}</option>{parts.map(p=><option key={p.id} value={p.id}>{p.tracking_reference} · {p.quantity_kg} kg</option>)}</select><span className="text-xs">{locale==="hi"?"क्षति या कम डिलीवरी के लिए शिपमेंट चुनें।":"Select the affected shipment for damage or short delivery. Recall is an order-level issue."}</span></label>}
          <label>{copy.details}<textarea className="account-input p-3" name="details" minLength={5} maxLength={1000} required /></label>
          <SubmitButton label={copy.open} waiting={copy.waiting} />
        </form>
      )}
      {cases.length ? <ul className="grid gap-4">{cases.map((item) => (
        <li key={item.id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4">
          <h4 className="font-semibold">{copy.kinds[item.category]} · {copy.states[item.status]}</h4>
          {item.part_id&&<p className="text-sm break-all">{locale==="hi"?"शिपमेंट":"Shipment"}: {parts.find(p=>p.id===item.part_id)?.tracking_reference??item.part_id}</p>}
          <p className="whitespace-pre-line break-words">{item.description}</p>
          {item.decision_note && <p className="break-words">{item.decision_note}</p>}
          {item.refund_amount_inr !== null && <p>{copy.amount} · {currency.format(item.refund_amount_inr)}</p>}
          {item.refund_reference && <p className="break-all">{copy.reference} · {item.refund_reference}</p>}
          {item.receipt_note && <p className="break-words">{item.receipt_note}</p>}
          {reviews.filter(r=>r.case_id===item.id).map(r=><p key={r.id} className="break-words border-t border-[var(--border)] pt-2 text-sm">{locale==="hi"?"स्वतंत्र समीक्षा":"Independent review"} · {r.action.replaceAll("_"," ")} · {r.recorded_at.slice(0,10)} · {r.note}</p>)}
          {supplierOwner && item.status === "open" && (
            <form className="grid gap-3" action={advance}>
              <input type="hidden" name="case" value={item.id} />
              <label>{copy.decision}<select className="account-input" name="decision" defaultValue="" required>
                <option value="" disabled>—</option>
                <option value="resolved">{copy.states.resolved}</option>
                <option value="declined">{copy.states.declined}</option>
                {paid && <option value="refund_approved">{copy.states.refund_approved}</option>}
              </select></label>
              {paid && <label>{copy.amount}<input className="account-input" name="amount" type="number" step="0.01" min="0.01" /></label>}
              <label>{copy.note}<textarea className="account-input p-3" name="note" minLength={3} maxLength={500} required /></label>
              <SubmitButton label={copy.decide} waiting={copy.waiting} />
            </form>
          )}
          {supplierOwner && item.status === "refund_approved" && (
            <form className="grid gap-3" action={advance}>
              <input type="hidden" name="case" value={item.id} />
              <input type="hidden" name="decision" value="refund_sent" />
              <p>{copy.refundHelp}</p>
              <label>{copy.amount}<input className="account-input" name="amount" type="number" step="0.01" min="0.01" required /></label>
              <label>{copy.reference}<input className="account-input" name="reference" minLength={6} maxLength={80} required /></label>
              <SubmitButton label={copy.sent} waiting={copy.waiting} />
            </form>
          )}
          {buyerOwner && item.status === "refund_sent" && (
            <form className="grid gap-3" action={advance}>
              <input type="hidden" name="case" value={item.id} />
              <p>{copy.confirmHelp}</p>
              <label>{copy.decision}<select className="account-input" name="decision" defaultValue="" required>
                <option value="" disabled>—</option>
                <option value="refund_confirmed">{copy.states.refund_confirmed}</option>
                <option value="refund_disputed">{copy.states.refund_disputed}</option>
              </select></label>
              <label>{copy.credit}<input className="account-input" name="amount" type="number" step="0.01" min="0.01" /></label>
              <label>{copy.note}<textarea className="account-input p-3" name="note" minLength={3} maxLength={500} required /></label>
              <SubmitButton label={copy.receipt} waiting={copy.waiting} />
            </form>
          )}
        </li>
      ))}</ul> : <p>{copy.empty}</p>}
    </section>
  );
}
