import {randomUUID} from "node:crypto";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {checkoutCopy} from "../../../../locales/checkout";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";
import {CheckoutForm,type CheckoutQuote} from "../../../../components/checkout-form";
export const dynamic="force-dynamic";
type Candidate={id:string;group_id:string|null;ingredient_name:string;supplier_name:string|null;quantity_kg:number;supplier_id:string};
export default async function Checkout({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{org?:string;status?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=checkoutCopy[locale],root=`/${locale}`;
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const member=await client.from("organisation_memberships").select("organisation_id,role,organisations(name)").eq("user_id",session.data.user.id);
 const owners=(member.data??[]).filter(m=>m.role==="owner"),orgs=new Set((member.data??[]).map(m=>m.organisation_id)),search=await searchParams,org=owners.find(m=>m.organisation_id===search.org)?.organisation_id??owners[0]?.organisation_id;
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const [requests,history]=org?await Promise.all([client.from("ingredient_rfqs").select("id,group_id,ingredient_name,supplier_name,quantity_kg,supplier_id").eq("buyer_id",org).eq("status","open").gte("needed_by",today).order("created_at",{ascending:false}).limit(50),client.from("ingredient_checkouts").select("id,total_inr,created_at,ingredient_checkout_orders(order_id,ingredient_purchase_orders(rfq_id,ingredient_name,supplier_name))").eq("buyer_id",org).order("created_at",{ascending:false}).limit(20)]):[null,null];
 const candidates=(requests?.data??[] as Candidate[]).filter(r=>!orgs.has(r.supplier_id));
 const results=await Promise.all(candidates.map(async r=>({r,q:await client.from("ingredient_quote_revisions").select("revision,landed_total_inr,valid_through,terms").eq("rfq_id",r.id).order("revision",{ascending:false}).limit(1).maybeSingle()})));
 const quotes:CheckoutQuote[]=results.flatMap(({r,q})=>{const v=q.data;if(!v||v.valid_through<today||typeof v.landed_total_inr!=="number"||!Number.isFinite(v.landed_total_inr)||v.landed_total_inr>=1e12||v.landed_total_inr<=0||!/^\d+(?:\.\d{1,2})?$/.test(String(v.landed_total_inr)))return [];return [{...r,supplier_name:r.supplier_name??r.supplier_id,revision:v.revision,amount:v.landed_total_inr.toFixed(2),valid_through:v.valid_through,terms:v.terms}];});
 const failed=Boolean(member.error||requests?.error||history?.error||results.some(x=>x.q.error));
 return <main className="mx-auto grid max-w-4xl gap-4 px-6 py-12"><Link className="underline" href={root+"/account/rfqs"}>{c.back}</Link><header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"कोटेशन चेकआउट":"Negotiated checkout"}</p><h1 className="text-3xl font-semibold">{c.title}</h1><p>{c.notice}</p></header><p className="text-sm">{c.limit}</p>{org&&<Link className="underline" href={root+"/account/procurement/"+org}>{locale==="hi"?"खरीद बजट और स्वीकृति जाँचें":"Review procurement budget and approvals"}</Link>}
 {search.status==="saved"&&<p role="status">{c.saved}</p>}{(search.status==="error"||failed)&&<p role="alert">{c.error}</p>}
 {owners.length>0?<form method="get" className="directory-search"><label>{c.org}<select name="org" className="account-input" defaultValue={org}>{owners.map(m=>{const row=Array.isArray(m.organisations)?m.organisations[0]:m.organisations;return <option key={m.organisation_id} value={m.organisation_id}>{row?.name??m.organisation_id}</option>})}</select></label><button className="language-link">{c.open}</button></form>:!member.error&&<p>{c.noOwner}</p>}
 {org&&!failed&&(quotes.length?<CheckoutForm key={org} locale={locale} org={org} checkoutKey={randomUUID()} quotes={quotes}/>:<p>{c.none}</p>)}
 <section className="grid gap-3" id="checkout-history"><h2 className="text-xl font-semibold">{c.history}</h2>{(history?.data??[]).map(h=><article className="grid gap-2 rounded border border-[var(--border)] p-3" key={h.id}><div className="project-facts"><div><small>{locale==="hi"?"कुल":"Total"}</small><strong>₹{h.total_inr}</strong></div><div><small>{locale==="hi"?"तारीख":"Created on"}</small><strong>{h.created_at.slice(0,10)}</strong></div></div>{h.ingredient_checkout_orders.map(item=>{const o=Array.isArray(item.ingredient_purchase_orders)?item.ingredient_purchase_orders[0]:item.ingredient_purchase_orders;return <Link className="underline" key={item.order_id} href={root+"/account/rfqs?request="+o?.rfq_id}>{c.order}: {o?.ingredient_name??item.order_id} · {o?.supplier_name}</Link>})}</article>)}</section></main>;
}
