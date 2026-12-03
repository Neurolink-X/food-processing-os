import {randomUUID} from "node:crypto";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {researchCopy} from "../../../../locales/research";
import {identityClient} from "../../../../server/modules/identity/client";
import {updateResearch} from "../../../../server/modules/research/actions";
import {SubmitButton} from "../../../../components/submit-button";
export const dynamic="force-dynamic";
type Evidence={id:string;topic:string;source_title:string;source_url:string;observed_on:string;geography:string;data_period:string;finding:string;methodology:string;limitations:string};
type Project={id:string;name:string};
type Version={revision:number;concept:string;experiment_plan:string;observations:string;evidence_id:string|null};
export default async function Research({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{org?:string;project?:string;status?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=researchCopy[locale],root=`/${locale}`;
 const client=await identityClient(),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const member=await client.from("organisation_memberships").select("organisation_id,role,organisations(name)").eq("user_id",session.data.user.id).in("role",["owner","manager"]);
 const memberships=member.data??[],search=await searchParams;
 const org=memberships.find(m=>m.organisation_id===search.org)?.organisation_id??memberships[0]?.organisation_id;
 const [ev,projects]=org?await Promise.all([client.from("research_evidence").select("id,topic,source_title,source_url,observed_on,geography,data_period,finding,methodology,limitations").eq("organisation_id",org).order("created_at",{ascending:false}).limit(100),client.from("innovation_projects").select("id,name").eq("organisation_id",org).order("created_at",{ascending:false}).limit(50)]):[null,null];
 const evidence:Evidence[]=ev?.data??[],items:Project[]=projects?.data??[],chosen=items.find(p=>p.id===search.project);
 const result=chosen?await client.from("innovation_versions").select("revision,concept,experiment_plan,observations,evidence_id").eq("project_id",chosen.id).order("revision",{ascending:false}).limit(30):null;
 const versions:Version[]=result?.data??[],latest=versions[0],failed=Boolean(member.error||ev?.error||projects?.error||result?.error);
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const action=updateResearch.bind(null,locale);
 return <main className="mx-auto grid max-w-5xl gap-5 px-6 py-12"><Link className="underline" href={root+"/account"}>{c.back}</Link><header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"साक्ष्य और नवाचार":"Evidence & innovation"}</p><h1 className="text-3xl font-semibold">{c.title}</h1><p>{c.notice}</p><p className="text-sm text-[var(--muted)]">{c.bounds}</p></header>
 {search.status==="saved"&&<p role="status">{c.saved}</p>}{(search.status==="error"||failed)&&<p role="alert">{c.error}</p>}
 {memberships.length>0?<form method="get" className="flex flex-wrap items-end gap-3"><label>{c.org}<select className="account-input" name="org" defaultValue={org}>{memberships.map(m=>{const row=Array.isArray(m.organisations)?m.organisations[0]:m.organisations;return <option key={m.organisation_id} value={m.organisation_id}>{row?.name??m.organisation_id}</option>})}</select></label><button className="language-link" type="submit">{c.choose}</button></form>:!member.error&&<p>{c.noOrg}</p>}
 {org&&!failed&&<><section className="grid gap-3 rounded-lg border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{c.source}</h2><form action={action.bind(null,"evidence")} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="org" value={org}/><input type="hidden" name="key" value={randomUUID()}/>
 <label>{c.topic}<input className="account-input" name="topic" minLength={3} maxLength={150} required/></label><label>{c.sourceTitle}<input className="account-input" name="title" minLength={3} maxLength={200} required/></label><label className="sm:col-span-2">{c.url}<input className="account-input" name="url" type="url" maxLength={1000} required/></label><label>{c.date}<input className="account-input" name="date" type="date" max={today} required/></label><label>{c.region}<input className="account-input" name="region" minLength={2} maxLength={150} required/></label><label>{c.period}<input className="account-input" name="period" minLength={2} maxLength={150} required/></label>
 {(["finding","method","limits"] as const).map(k=><label className="sm:col-span-2" key={k}>{c[k]}<textarea className="account-input p-3" name={k} minLength={k==="finding"?10:5} maxLength={k==="finding"?3000:1000} required/></label>)}<SubmitButton label={c.saveEvidence} waiting={c.wait}/></form></section>
 <section className="grid gap-3"><h2 className="text-xl font-semibold">{c.evidence}</h2>{evidence.length===0&&<p>{c.empty}</p>}{evidence.map(e=><details className="rounded border border-[var(--border)] p-3" key={e.id}><summary>{e.topic} · {e.observed_on}</summary><p className="break-words">{e.source_title} · {e.geography} · {e.data_period}</p><p className="break-all text-sm">{e.source_url}</p><p className="whitespace-pre-wrap break-words">{e.finding}</p><p className="break-words">{c.method}: {e.methodology}</p><p className="break-words">{c.limits}: {e.limitations}</p></details>)}</section>
 <section className="grid gap-3 rounded border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{c.innovation}</h2><Link className="underline" href={"?org="+org}>{c.newProject}</Link>{items.map(p=><Link className="language-link" aria-current={p.id===chosen?.id?"page":undefined} key={p.id} href={"?org="+org+"&project="+p.id}>{p.name}</Link>)}
 <form className="grid gap-3" action={action.bind(null,"version")}><input type="hidden" name="org" value={org}/><input type="hidden" name="key" value={chosen?.id??randomUUID()}/><input type="hidden" name="revision" value={latest?.revision??0}/>
 <label>{c.name}<input className="account-input" name="name" defaultValue={chosen?.name} readOnly={Boolean(chosen)} minLength={3} maxLength={150} required/></label>
 {(["idea","plan","results"] as const).map(k=><label key={k}>{c[k]}<textarea className="account-input p-3" name={k} defaultValue={k==="idea"?latest?.concept:k==="plan"?latest?.experiment_plan:latest?.observations} minLength={k==="results"?3:10} maxLength={3000} required/></label>)}
 <label>{c.link}<select className="account-input" name="evidence" defaultValue={latest?.evidence_id??""}><option value="">{c.none}</option>{evidence.map(e=><option key={e.id} value={e.id}>{e.topic} · {e.observed_on}</option>)}</select></label><SubmitButton label={c.save} waiting={c.wait}/></form>
 {versions.map(v=><details key={v.revision} className="rounded border border-[var(--border)] p-3"><summary>{c.revision} {v.revision}</summary><p className="whitespace-pre-wrap break-words">{v.concept}</p><p className="whitespace-pre-wrap break-words">{v.experiment_plan}</p><p className="whitespace-pre-wrap break-words">{v.observations}</p><p>{c.link}: {evidence.find(e=>e.id===v.evidence_id)?.topic??v.evidence_id??c.none}</p></details>)}</section></>}
 </main>;
}
