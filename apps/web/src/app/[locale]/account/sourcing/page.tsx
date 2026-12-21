import {ExportFreight,type FreightPlan,type FreightEvent} from "../../../../components/export-freight";
import {ExportSettlement,ExportReviewStatus,type ExportPayment,type ExportReview} from "../../../../components/export-settlement";
import {ExportWorkspace,type ExportQuote,type ExportSelection,type ExportDocument} from "../../../../components/export-workspace";
import { warehouseCopy } from "../../../../locales/warehouses";
import { HarvestPickup, type Centre, type Pickup } from "../../../../components/harvest-pickup";
import { collectionCopy } from "../../../../locales/collections";
import { updateCollection } from "../../../../server/modules/sourcing/collection-actions";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../components/submit-button";
import { harvestCopy } from "../../../../locales/harvest";
import { isLocale } from "../../../../locales/messages";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";
import { updateHarvest } from "../../../../server/modules/sourcing/actions";
import { countryCodes } from "../../../../server/modules/sourcing/countries";

export const dynamic = "force-dynamic";

type Membership = { organisation_id: string; role: string; organisations: { name: string } | { name: string }[] | null };
type Offer = { id: string; crop: string; estimated_kg: number; available_from: string; available_through?: string; supplier_name: string };
type OwnOffer = { id: string; organisation_id: string; crop: string; available_through: string; closed_at: string | null };
type Enquiry = { id: string; buyer_id: string; supplier_id: string; crop: string; requested_kg: number; destination_country: string;
  delivery_place: string; required_by: string; requirements: string; response: string | null; closed_at: string | null; harvest_pickups: Pickup[] };

export default async function Sourcing({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<{ offer?: string; status?: string; collection?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const root = `/${locale}`;
  const client = await identityClient();
  const session = client?await verifiedSession(client):undefined;
  if (!client || !session?.data.user?.email_confirmed_at) {const raw=(await searchParams).offer,offer=typeof raw==="string"&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(raw)?raw:"";redirect(root+"/auth/login"+(offer?"?"+new URLSearchParams({next:root+"/account/sourcing?offer="+offer}):""));}
  const { offer, status, collection } = await searchParams;
  const offerId = typeof offer === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(offer) ? offer : "";
  const [memberships, profiles, owned, requests, selection, centreResult] = await Promise.all([
    client.from("organisation_memberships").select("organisation_id,role,organisations(name)").eq("user_id", session.data.user.id),
    client.from("organisation_business_profiles").select("organisation_id").eq("business_type", "farmer_fpo"),
    client.from("harvest_offers").select("id,organisation_id,crop,available_through,closed_at").order("created_at", { ascending: false }).limit(50),
    client.from("harvest_enquiries").select("id,buyer_id,supplier_id,crop,requested_kg,destination_country,delivery_place,required_by,requirements,response,closed_at,harvest_pickups(id,enquiry_id,status,centre_name,centre_address,pickup_on,planned_kg,gross_kg,tare_kg,net_kg,weighment_reference,receipt_note,cancellation_note)")
      .order("created_at", { ascending: false }).limit(50),
    offerId ? client.rpc("discover_harvest", { crop_query: "", target_offer: offerId }) : null,
    client.from("harvest_collection_centres").select("id,organisation_id,name,address,closed_at").order("name"),
  ]);
  const memberRows: Membership[] = memberships.data ?? [];
  const roles = new Map(memberRows.map((item) => [item.organisation_id, item.role]));
  const canEdit = (org: string) => ["owner", "manager"].includes(roles.get(org) ?? "");
  const editors = memberRows.filter((item) => canEdit(item.organisation_id));
  const farms = new Set((profiles.data ?? []).map((item) => item.organisation_id));
  const farmEditors = editors.filter((item) => farms.has(item.organisation_id));
  const chosen: Offer | undefined = selection?.data?.[0];
  const enquiries: Enquiry[] = requests.data ?? [];
  const exportIds=enquiries.filter(item=>item.destination_country!=="IN").map(item=>item.id);
  const [exportQuotes,exportSelections,exportDocuments]=exportIds.length?await Promise.all([client.from("export_quote_versions").select("*").in("enquiry_id",exportIds).order("revision",{ascending:false}).limit(1000),client.from("export_quote_selections").select("enquiry_id,revision").in("enquiry_id",exportIds),client.from("export_document_references").select("id,enquiry_id,document_kind,reference,issuer,issued_on").in("enquiry_id",exportIds).order("recorded_at",{ascending:false}).limit(1000)]):[null,null,null];
  const [freightPlans,freightEvents]=exportIds.length?await Promise.all([client.from("export_freight_plans").select("enquiry_id,revision,transport_mode,carrier,booking_reference,origin,destination,planned_departure,planned_arrival,note").in("enquiry_id",exportIds).order("revision",{ascending:false}).limit(1000),client.from("export_freight_events").select("id,enquiry_id,plan_revision,event_kind,observed_at,location,evidence,note").in("enquiry_id",exportIds).order("observed_at",{ascending:false}).limit(1000)]):[null,null];
  const documentIds=(exportDocuments?.data??[]).map(d=>d.id);
  const [exportPayments,exportReviews]=await Promise.all([exportIds.length?client.from("export_payment_records").select("id,enquiry_id,currency,amount,bank_reference,received_on,status,decision_note").in("enquiry_id",exportIds).order("recorded_at",{ascending:false}).limit(1000):null,documentIds.length?client.from("export_document_reviews").select("document_id,revision,decision,evidence_note,reviewed_at").in("document_id",documentIds).order("revision",{ascending:false}).limit(1000):null]);
  const own: OwnOffer[] = owned.data ?? [];
  const centres: Centre[] = centreResult.data ?? [];
  const copy = harvestCopy[locale];
  const pickupCopy = collectionCopy[locale];
  const collectionAction = updateCollection.bind(null, locale);
  const action = updateHarvest.bind(null, locale);
  const displayNames = new Intl.DisplayNames([locale], { type: "region" });
  const countries = countryCodes.map((code) => ({ code, label: displayNames.of(code) ?? code }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const orgOptions = (items: Membership[]) => items.map((item) => {
    const org = Array.isArray(item.organisations) ? item.organisations[0] : item.organisations;
    return <option key={item.organisation_id} value={item.organisation_id}>{org?.name ?? item.organisation_id}</option>;
  });

  return (
    <main className="mx-auto grid max-w-4xl gap-6 px-6 py-12 fz-quote-workspace">
      <nav className="flex flex-wrap gap-4"><Link className="underline" href={`${root}/account`}>{copy.account}</Link>
        <Link className="underline" href={`${root}/harvest`}>{copy.browse}</Link><Link className="underline" href={`${root}/account/warehouses`}>{warehouseCopy[locale].title}</Link></nav>
      <header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"कृषि और व्यापार संचालन":"Agriculture & trade operations"}</p><h1 className="text-3xl font-semibold">{copy.workspace}</h1></header><nav className="detail-nav" aria-label={locale==="hi"?"व्यापार नेविगेशन":"Trade navigation"}><a href="#publish-harvest">{copy.publish}</a><a href="#collection-centres">{pickupCopy.centres}</a><a href="#trade-enquiries">{copy.enquiries}</a></nav>
      {status === "saved" && <p role="status">{copy.saved}</p>}
      {status === "error" && <p role="alert">{copy.failed}</p>}
      {collection === "saved" && <p role="status">{pickupCopy.saved}</p>}
      {collection === "error" && <p role="alert">{pickupCopy.error}</p>}
      {(memberships.error || profiles.error || owned.error || requests.error || selection?.error || centreResult.error) && <p role="alert">{copy.unavailable}</p>}
      {chosen ? (
        <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4">
          <h2 className="text-xl font-semibold">{copy.send}</h2>
          <p>{chosen.crop} · {chosen.supplier_name} · {copy.estimate} {chosen.estimated_kg} kg</p>
          <p>{copy.exportNote}</p>
          {editors.length ? <form className="grid gap-3" action={action.bind(null, "enquire")}>
            <input type="hidden" name="offer" value={chosen.id} />
            <input type="hidden" name="key" value={randomUUID()} />
            <label>{copy.organisation}<select className="account-input" name="org" required>{orgOptions(editors)}</select></label>
            <label>{copy.quantity}<input className="account-input" name="quantity" type="number" min="0.001" max={chosen.estimated_kg} step="0.001" required /></label>
            <label>{copy.destination}<select className="account-input" name="country" defaultValue="IN" required>
              {countries.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
            </select></label>
            <label>{copy.place}<input className="account-input" name="place" minLength={2} maxLength={120} required /></label>
            <label>{copy.needed}<input className="account-input" name="needed" type="date" min={today > chosen.available_from ? today : chosen.available_from} required /></label>
            <label>{copy.requirements}<textarea className="account-input p-3" name="details" minLength={5} maxLength={1000} required /></label>
            <SubmitButton label={copy.send} waiting={copy.waiting} />
          </form> : <p>{copy.noOrg}</p>}
        </section>
      ) : offerId && !selection?.error && <p>{copy.none}</p>}
      <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4" id="publish-harvest">
        <h2 className="text-xl font-semibold">{copy.publish}</h2>
        {farmEditors.length ? <form className="grid gap-3" action={action.bind(null, "publish")}>
          <input type="hidden" name="key" value={randomUUID()} />
          <label>{copy.organisation}<select className="account-input" name="org" required>{orgOptions(farmEditors)}</select></label>
          <label>{copy.crop}<input className="account-input" name="crop" minLength={2} maxLength={120} required /></label>
          <label>{copy.grade}<input className="account-input" name="grade" minLength={2} maxLength={80} required /></label>
          <label>{copy.collection}<input className="account-input" name="place" minLength={2} maxLength={120} required /></label>
          <label>{copy.from}<input className="account-input" name="starts" type="date" required /></label>
          <label>{copy.through}<input className="account-input" name="ends" type="date" min={today} required /></label>
          <label>{copy.quantity}<input className="account-input" name="quantity" type="number" min="0.001" step="0.001" required /></label>
          <label>{copy.price}<input className="account-input" name="price" type="number" min="0.01" step="0.01" required /></label>
          <SubmitButton label={copy.publish} waiting={copy.waiting} />
        </form> : <p>{copy.noEligible}</p>}
        {own.length > 0 && <><h3 className="font-semibold">{copy.offers}</h3>
          <ul className="grid gap-3">{own.map((item) => <li className="flex flex-wrap items-center gap-3" key={item.id}>
            <span>{item.crop} · {item.closed_at ? copy.closed : item.available_through}</span>
            {!item.closed_at && canEdit(item.organisation_id) && <form action={action.bind(null, "close")}>
              <input type="hidden" name="offer" value={item.id} /><SubmitButton label={copy.closeOffer} waiting={copy.waiting} />
            </form>}
          </li>)}</ul></>}
      </section>
      {(farmEditors.length > 0 || centres.length > 0) && (
        <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4" id="collection-centres">
          <h2 className="text-xl font-semibold">{pickupCopy.centres}</h2>
          {farmEditors.length > 0 && <form className="grid gap-3" action={collectionAction.bind(null, "add")}>
            <input type="hidden" name="centre" value={randomUUID()} />
            <label>{copy.organisation}<select className="account-input" name="org" required>{orgOptions(farmEditors)}</select></label>
            <label>{pickupCopy.name}<input className="account-input" name="name" minLength={2} maxLength={120} required /></label>
            <label>{pickupCopy.address}<textarea className="account-input p-3" name="address" minLength={10} maxLength={500} required /></label>
            <SubmitButton label={pickupCopy.add} waiting={pickupCopy.waiting} />
          </form>}
          {centres.length > 0 && <ul className="grid gap-3">{centres.map((centre) => (
            <li key={centre.id} className="grid gap-2 border-t border-[var(--border)] pt-3">
              <p className="font-semibold">{centre.name}{centre.closed_at && ` · ${copy.closed}`}</p>
              <p className="whitespace-pre-line break-words">{centre.address}</p>
              {!centre.closed_at && canEdit(centre.organisation_id) && <form action={collectionAction.bind(null, "close")}>
                <input type="hidden" name="org" value={centre.organisation_id} />
                <input type="hidden" name="centre" value={centre.id} />
                <SubmitButton label={pickupCopy.close} waiting={pickupCopy.waiting} />
              </form>}
            </li>
          ))}</ul>}
        </section>
      )}
      <section className="grid gap-4" id="trade-enquiries">
        <h2 className="text-xl font-semibold">{copy.enquiries}</h2>
        {enquiries.length ? <ul className="grid gap-3">{enquiries.map((item) => (
          <li key={item.id} className="grid gap-3 rounded-lg border border-[var(--border)] p-4">
            <h3 className="font-semibold">{item.crop} · {item.destination_country === "IN" ? copy.domestic : copy.export}</h3>
            <p>{item.requested_kg} kg · {displayNames.of(item.destination_country)} · {item.delivery_place} · {item.required_by}</p>
            <p className="break-words">{item.requirements}</p>
            {item.response ? <p className="break-words">{copy.response} · {item.response}</p> : !item.closed_at && <p>{copy.awaiting}</p>}
            {item.closed_at ? <p>{copy.closed}</p> : <>
              {!item.response && canEdit(item.supplier_id) && <form className="grid gap-3" action={action.bind(null, "reply")}>
                <input type="hidden" name="enquiry" value={item.id} />
                <label>{copy.response}<textarea className="account-input p-3" name="response" minLength={5} maxLength={1000} required /></label>
                <SubmitButton label={copy.reply} waiting={copy.waiting} />
              </form>}
              {canEdit(item.buyer_id) && !item.harvest_pickups.some(({ status }) => ["proposed", "confirmed", "weighed"].includes(status)) && <form action={action.bind(null, "end")}>
                <input type="hidden" name="enquiry" value={item.id} /><SubmitButton label={copy.close} waiting={copy.waiting} />
              </form>}
            </>}
            {item.destination_country!=="IN"&&<ExportWorkspace locale={locale} enquiry={item.id} quotes={((exportQuotes?.data??[]) as ExportQuote[]).filter(q=>q.enquiry_id===item.id)} selection={((exportSelections?.data??[]) as ExportSelection[]).find(q=>q.enquiry_id===item.id)} documents={((exportDocuments?.data??[]) as ExportDocument[]).filter(d=>d.enquiry_id===item.id)} supplierEditor={canEdit(item.supplier_id)&&!roles.has(item.buyer_id)} buyerOwner={roles.get(item.buyer_id)==="owner"&&!roles.has(item.supplier_id)} closed={Boolean(item.closed_at)} today={today} deadline={item.required_by} failed={Boolean(exportQuotes?.error||exportSelections?.error||exportDocuments?.error)}/>}
            {item.destination_country!=="IN"&&exportSelections?.data?.some(s=>s.enquiry_id===item.id)&&<ExportFreight locale={locale} enquiry={item.id} plans={((freightPlans?.data??[]) as FreightPlan[]).filter(p=>p.enquiry_id===item.id)} events={((freightEvents?.data??[]) as FreightEvent[]).filter(e=>e.enquiry_id===item.id)} editable={canEdit(item.supplier_id)&&!roles.has(item.buyer_id)} failed={Boolean(freightPlans?.error||freightEvents?.error||(freightPlans?.data?.length??0)>=1000||(freightEvents?.data?.length??0)>=1000)}/>}
            {item.destination_country!=="IN"&&exportSelections?.data?.some(s=>s.enquiry_id===item.id)&&<><ExportSettlement locale={locale} enquiry={item.id} currency={(exportQuotes?.data??[]).find(q=>q.enquiry_id===item.id&&q.revision===exportSelections?.data?.find(s=>s.enquiry_id===item.id)?.revision)?.currency??""} quoteTotal={(exportQuotes?.data??[]).find(q=>q.enquiry_id===item.id&&q.revision===exportSelections?.data?.find(s=>s.enquiry_id===item.id)?.revision)?.total} payments={((exportPayments?.data??[]) as ExportPayment[]).filter(p=>p.enquiry_id===item.id)} buyerEditor={canEdit(item.buyer_id)&&!roles.has(item.supplier_id)} supplierOwner={roles.get(item.supplier_id)==="owner"&&!roles.has(item.buyer_id)} today={today} failed={Boolean(exportPayments?.error||exportQuotes?.error||(exportPayments?.data?.length??0)>=1000||(exportQuotes?.data?.length??0)>=1000)}/>{!exportReviews?.error&&(exportReviews?.data?.length??0)<1000&&(exportDocuments?.data??[]).filter(d=>d.enquiry_id===item.id).map(d=><div key={d.id}><p className="break-words text-sm">{d.reference}</p><ExportReviewStatus locale={locale} reviews={((exportReviews?.data??[]) as ExportReview[]).filter(r=>r.document_id===d.id)}/></div>)}</>}
            {item.destination_country === "IN" && (
              <HarvestPickup locale={locale} enquiry={item.id} pickups={item.harvest_pickups}
                centres={centres.filter((centre) => centre.organisation_id === item.supplier_id && !centre.closed_at)}
                supplierEditor={canEdit(item.supplier_id)} buyerEditor={canEdit(item.buyer_id)}
                canPropose={!item.closed_at && Boolean(item.response) && canEdit(item.supplier_id)} today={today} deadline={item.required_by} />
            )}
          </li>
        ))}</ul> : !requests.error && <p>{copy.noEnquiries}</p>}
      </section>
    </main>
  );
}
