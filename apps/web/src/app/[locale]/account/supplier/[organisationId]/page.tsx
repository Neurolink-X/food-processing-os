import { masterCopy } from "../../../../../locales/master-catalog";
import { changeMaster } from "../../../../../server/modules/catalog/master-actions";
import { stockCopy } from "../../../../../locales/stock";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../../components/submit-button";
import { catalogCopy } from "../../../../../locales/catalog";
import { isLocale } from "../../../../../locales/messages";
import { changeCatalog } from "../../../../../server/modules/catalog/actions";
import {identityClient,verifiedSession} from "../../../../../server/modules/identity/client";

export const dynamic = "force-dynamic";

export default async function SupplierWorkspace({ params, searchParams }: {
  params: Promise<{ locale: string; organisationId: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale, organisationId: org } = await params;
  if (!isLocale(locale) || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(org)) notFound();
  const client = await identityClient();
  const session = client?await verifiedSession(client):undefined;
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`/${locale}/auth/login`);
  const [membership, evidence, listings, profile, masters] = await Promise.all([
    client.from("organisation_memberships").select("role").eq("organisation_id", org).eq("user_id", session.data.user.id).maybeSingle(),
    client.from("supplier_evidence").select("id,issuer,reference,valid_through,status,decision_note").eq("organisation_id", org).order("created_at", { ascending: false }),
    client.from("ingredient_listings").select("id,name,published,master_ingredient_id").eq("organisation_id", org).order("created_at", { ascending: false }),
    client.from("organisation_business_profiles").select("business_type,revision").eq("organisation_id", org).maybeSingle(),
    client.from("master_ingredients").select("id,name_en,name_hi").order("name_en").limit(1000),
  ]);
  if (!membership.data) notFound();
  const supplierProfile = profile.data && ["supplier", "manufacturer", "farmer_fpo"].includes(profile.data.business_type);
  const approval = supplierProfile ? await client.from("organisation_business_reviews").select("status")
    .eq("organisation_id", org).eq("revision", profile.data?.revision).maybeSingle() : null;
  const copy = catalogCopy[locale], master=masterCopy[locale];
  const { status } = await searchParams;
  const owner = membership.data.role === "owner";
  const editor = owner || membership.data.role === "manager";
  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-6 py-12">
      <Link className="underline" href={`/${locale}/account`}>{copy.back}</Link>
      <header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"आपूर्तिकर्ता संचालन":"Supplier operations"}</p><h1 className="text-3xl font-semibold">{copy.supplier}</h1></header>{!listings.error&&!evidence.error&&<div className="dashboard-metrics">{[[locale==="hi"?"प्रकाशित उत्पाद":"Published products",(listings.data??[]).filter(x=>x.published).length],[locale==="hi"?"अप्रकाशित उत्पाद":"Unpublished products",(listings.data??[]).filter(x=>!x.published).length],[locale==="hi"?"प्रमाण रिकॉर्ड":"Evidence records",(evidence.data??[]).length]].map(([label,value])=><div className="metric-card" key={label}><p className="text-sm">{label}</p><p className="text-2xl font-semibold">{value}</p></div>)}</div>}<nav className="detail-nav" aria-label={locale==="hi"?"आपूर्तिकर्ता नेविगेशन":"Supplier navigation"}><a href="#supplier-evidence">{copy.evidence}</a><a href="#supplier-products">{copy.listings}</a></nav>
      {owner&&<Link className="w-fit underline" href={`/${locale}/account/supplier/${org}/direct`}>{locale==="hi"?"उपभोक्ता ऑफर":"B2C / D2C offers"}</Link>}
      <Link className="w-fit underline" href={"/"+locale+"/account/supplier/"+org+"/specifications"}>{locale==="hi"?"उत्पाद विनिर्देश और मूल्य स्तर":"Product specifications and price tiers"}</Link>
      <Link className="w-fit underline" href={`/${locale}/account/supplier/${org}/stock`}>{stockCopy[locale].stock}</Link>
      {status === "saved" && <p role="status">{copy.saved}</p>}
      {status === "failed" && <p role="alert">{copy.failed}</p>}
      <section id="supplier-evidence" className="grid gap-3">
        <h2 className="text-xl font-semibold">{copy.evidence}</h2>
        {owner && <p>{copy.evidenceHelp}</p>}
        {owner && approval?.data?.status === "approved" && (
          <form className="grid gap-3" action={changeCatalog.bind(null, locale, org, "evidence")}>
            <label>{copy.source}<input className="account-input" name="issuer" minLength={2} maxLength={120} required /></label>
            <label>{copy.reference}<input className="account-input" name="reference" minLength={3} maxLength={120} required /></label>
            <label>{copy.expiry}<input className="account-input" name="expiry" type="date" required /></label>
            <SubmitButton label={copy.submit} waiting={copy.waiting} />
          </form>
        )}
        {evidence.error || profile.error || approval?.error ? <p role="alert">{copy.error}</p> :
          evidence.data?.length ? <ul className="grid gap-3">{evidence.data.map((item) => (
            <li key={item.id} className="break-words rounded-lg border border-[var(--border)] p-3">
              {item.issuer} · {item.reference} · {item.valid_through} · {copy[item.status as "pending" | "approved" | "rejected" | "revoked"]}
              {item.decision_note && <p>{item.decision_note}</p>}
            </li>
          ))}</ul> : <p>{copy.none}</p>}
      </section>
      <section id="supplier-products" className="grid gap-3">
        <h2 className="text-xl font-semibold">{copy.listings}</h2>
        <p>{copy.publishHelp}</p><p>{master.linkHelp}</p>{masters.error&&<p role="alert">{master.error}</p>}
        {editor && supplierProfile && (
          <form className="grid gap-3" action={changeCatalog.bind(null, locale, org, "draft")}>
            <label>{copy.name}<input className="account-input" name="name" minLength={2} maxLength={120} required /></label>
            <label>{copy.description}<textarea className="account-input py-2" name="description" minLength={10} maxLength={1000} required /></label>
            <label>{copy.min}<input className="account-input" name="min" type="number" step="0.001" min="0.001" max="999999999.999" required /></label>
            <label>{copy.price}<input className="account-input" name="price" type="number" step="0.01" min="0.01" max="9999999999.99" required /></label>
            <SubmitButton label={copy.draft} waiting={copy.waiting} />
          </form>
        )}
        {listings.error ? <p role="alert">{copy.error}</p> : listings.data?.length ? (
          <ul className="grid gap-3">{listings.data.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] p-3">
              <span>{item.name} · {item.published ? copy.published : copy.unpublished}</span>
              {item.master_ingredient_id ? <span>{master.linked}</span> : owner && (()=>{const matches=(masters.data??[]).filter(m=>[m.name_en,m.name_hi].some(name=>name.trim().toLowerCase()===item.name.trim().toLowerCase()));return matches.length?<form className="grid gap-2" action={changeMaster.bind(null,locale,"link",org)}><input type="hidden" name="listing" value={item.id}/><label>{master.title}<select className="account-input" name="master" required>{matches.map(m=><option key={m.id} value={m.id}>{m.name_en} · {m.name_hi}</option>)}</select></label><SubmitButton label={master.link} waiting={master.wait}/></form>:<p>{master.noMatch}</p>})()}
              {owner && <form action={changeCatalog.bind(null, locale, org, "publish")}>
                <input type="hidden" name="listing" value={item.id} />
                <input type="hidden" name="publish" value={item.published ? "no" : "yes"} />
                <SubmitButton label={item.published ? copy.unpublish : copy.publish} waiting={copy.waiting} />
              </form>}
            </li>
          ))}</ul>
        ) : <p>{copy.none}</p>}
      </section>
    </main>
  );
}
