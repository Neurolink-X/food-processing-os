import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../../locales/messages";
import {auditCopy} from "../../../../../locales/audit";
import {identityClient,verifiedSession} from "../../../../../server/modules/identity/client";
export const dynamic="force-dynamic";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const isDate=(v:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v};
export default async function AuditHistory({params,searchParams}:{params:Promise<{locale:string;organisationId:string}>;searchParams:Promise<{event?:string;from?:string;to?:string;page?:string}>}){
 const {locale,organisationId:org}=await params;if(!isLocale(locale)||!uuid.test(org))notFound();const c=auditCopy[locale],root=`/${locale}`;
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const actorId=session.data.user.id;
 const member=await client.from("organisation_memberships").select("role,organisations(name)").eq("organisation_id",org).eq("user_id",session.data.user.id).maybeSingle();
 if(member.error||member.data?.role!=="owner")notFound();
 const organisation=Array.isArray(member.data.organisations)?member.data.organisations[0]:member.data.organisations;
 const search=await searchParams;
 const field=(v:unknown)=>typeof v==="string"?v.trim():"";
 const event=field(search.event),from=field(search.from),to=field(search.to),n=Number(search.page),page=Number.isSafeInteger(n)?Math.min(1000,Math.max(1,n)):1;
 const valid=(!event||/^[a-z0-9_.-]{1,100}$/.test(event))&&(!from||isDate(from))&&(!to||isDate(to))&&(!from||!to||from<=to);
 let query=client.from("organisation_audit_events").select("id,event_type,actor_id,occurred_at").eq("organisation_id",org).order("occurred_at",{ascending:false}).order("id",{ascending:false});
 if(valid&&event)query=query.eq("event_type",event);
 if(valid&&from)query=query.gte("occurred_at",from+"T00:00:00Z");
 if(valid&&to)query=query.lte("occurred_at",to+"T23:59:59.999999Z");
 const result=valid?await query.range((page-1)*50,page*50):null;
 const rows=result?.data??[],link=(p:number)=>"?"+new URLSearchParams({event,from,to,page:String(p)}),format=new Intl.DateTimeFormat(locale==="hi"?"hi-IN":"en-IN",{dateStyle:"medium",timeStyle:"medium",timeZone:"UTC"});
 return <main className="mx-auto grid max-w-5xl gap-4 px-6 py-12"><Link className="underline" href={root+"/account"}>{c.back}</Link><h1 className="text-3xl font-semibold">{c.title}</h1><p className="font-medium">{organisation?.name??org}</p><p>{c.intro}</p>
 <form method="get" className="grid gap-3 rounded-lg border border-[var(--border)] p-4 sm:grid-cols-3"><label>{c.event}<input className="account-input" name="event" maxLength={100} defaultValue={event}/></label><label>{c.from}<input className="account-input" type="date" name="from" defaultValue={from}/></label><label>{c.to}<input className="account-input" type="date" name="to" defaultValue={to}/></label><button type="submit" className="language-link w-fit">{c.filter}</button></form>
 {!valid?<p role="alert">{c.invalid}</p>:result?.error?<p role="alert">{c.error}</p>:rows.length===0?<p>{c.empty}</p>:<ul className="grid gap-2">{rows.slice(0,50).map(row=><li className="grid gap-1 rounded border border-[var(--border)] p-3" key={row.id}><p className="break-words font-semibold">{row.event_type}</p><p>{c.time}: {format.format(new Date(row.occurred_at))}</p><p className="break-all text-sm">{c.actor}: {row.actor_id===actorId?c.self:row.actor_id}</p></li>)}</ul>}
 {valid&&!result?.error&&<nav className="flex items-center gap-3">{page>1&&<Link className="language-link" href={link(page-1)}>{c.previous}</Link>}<span>{c.page} {page}</span>{rows.length>50&&page<1000&&<Link className="language-link" href={link(page+1)}>{c.next}</Link>}</nav>}</main>;
}
