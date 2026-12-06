import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {analyticsCopy} from "../../../../locales/analytics";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";
export const dynamic="force-dynamic";
type Metrics={purchases:{orders:number;quoted_inr:string};sales:{orders:number;quoted_inr:string};checkouts:number;manufacturing_projects:number;domestic_shipment_receipts:number;export_payments:{currency:string;direction:"inbound"|"outbound";records:number;matched_amount:string}[]};
export default async function Analytics({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{org?:string;from?:string;to?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=analyticsCopy[locale],root=`/${locale}`;
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const members=await client.from("organisation_memberships").select("organisation_id,role,organisations(name)").eq("user_id",session.data.user.id).in("role",["owner","manager"]);
 const rows=members.data??[],search=await searchParams,org=rows.find(r=>r.organisation_id===search.org)?.organisation_id??rows[0]?.organisation_id;
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const date=(v:unknown)=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:undefined;
 const from=date(search.from)??today.slice(0,7)+"-01",to=date(search.to)??today;
 const result=org?await client.rpc("organisation_commerce_metrics",{org,start_on:from,end_on:to}):null;
 const entitlement=org?await client.rpc("has_enterprise_export",{org}):null;
 const m=(result?.data??null) as Metrics|null,failed=Boolean(members.error||result?.error);
 return <main className="mx-auto grid max-w-5xl gap-4 px-6 py-12"><Link href={root+"/account"} className="underline">{c.back}</Link><header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"उद्यम विश्लेषण":"Enterprise intelligence"}</p><h1 className="text-3xl font-semibold">{c.title}</h1><p>{c.notice}</p></header>
 {failed&&<p role="alert">{c.error}</p>}{!rows.length&&!members.error&&<p>{c.noOrg}</p>}
 {rows.length>0&&<form method="get" className="directory-search"><label>{c.org}<select className="account-input" name="org" defaultValue={org}>{rows.map(r=>{const o=Array.isArray(r.organisations)?r.organisations[0]:r.organisations;return <option key={r.organisation_id} value={r.organisation_id}>{o?.name??r.organisation_id}</option>})}</select></label><label>{c.from}<input type="date" className="account-input" name="from" defaultValue={from} max={today} required/></label><label>{c.to}<input type="date" className="account-input" name="to" defaultValue={to} max={today} required/></label><button className="language-link" type="submit">{c.apply}</button></form>}
 {m&&!failed&&<> {entitlement?.data===true&&org?<a className="language-link w-fit" href={root+"/account/analytics/export?"+new URLSearchParams({org,from,to})}>{c.exportCsv}</a>:<p className="text-sm">{c.exportLocked}</p>}<section className="dashboard-metrics">{(["purchases","sales"] as const).map(k=><article key={k} className="metric-card"><h2 className="font-semibold">{c[k]}</h2><p className="text-2xl">{m[k].orders}</p><p className="break-all">{c.quoted}: ₹{m[k].quoted_inr}</p></article>)}{(["checkouts","manufacturing_projects","domestic_shipment_receipts"] as const).map(k=><article key={k} className="rounded border border-[var(--border)] p-4"><h2 className="font-semibold">{c[k]}</h2><p className="text-2xl">{m[k]}</p></article>)}</section>
 <section className="grid gap-3"><h2 className="text-xl font-semibold">{c.export}</h2>{m.export_payments.length===0?<p>{c.none}</p>:<div className="table-scroll" tabIndex={0} role="region" aria-label={c.export}><table><thead><tr><th scope="col">{locale==="hi"?"मुद्रा / दिशा":"Currency / direction"}</th><th scope="col">{c.records}</th><th scope="col">{c.amount}</th></tr></thead><tbody>{m.export_payments.map(p=><tr key={p.currency+p.direction}><th scope="row">{p.currency} · {c[p.direction]}</th><td>{p.records}</td><td className="break-all">{p.matched_amount}</td></tr>)}</tbody></table></div>}</section></>}
 </main>;
}
