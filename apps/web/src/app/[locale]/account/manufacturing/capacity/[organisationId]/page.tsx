import Link from "next/link";
import {randomUUID} from "node:crypto";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../../../locales/messages";
import {identityClient,verifiedSession} from "../../../../../../server/modules/identity/client";
import {changeCapacity} from "../../../../../../server/modules/manufacturing/capacity-actions";
import {SubmitButton} from "../../../../../../components/submit-button";
export const dynamic="force-dynamic";
export default async function MachineCapacity({params,searchParams}:{params:Promise<{locale:string;organisationId:string}>;searchParams:Promise<{status?:string}>}){
 const {locale,organisationId:org}=await params;if(!isLocale(locale)||!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(org))notFound();
 const root="/"+locale+"/account/manufacturing",t=(en:string,hi:string)=>locale==="hi"?hi:en,wait=t("Saving…","सहेज रहे हैं…");
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;if(!client||!session?.data.user?.email_confirmed_at)redirect("/"+locale+"/auth/login");
 const [member,profile,machines]=await Promise.all([
  client.from("organisation_memberships").select("role").eq("organisation_id",org).eq("user_id",session.data.user.id).maybeSingle(),
  client.from("organisation_business_profiles").select("business_type").eq("organisation_id",org).maybeSingle(),
  client.from("manufacturing_machines").select("id,code,name,daily_output_kg").eq("organisation_id",org).order("code").limit(100)
 ]);
 if(member.error||profile.error||!["owner","manager"].includes(member.data?.role??"")||profile.data?.business_type!=="manufacturer")notFound();
 const ids=(machines.data??[]).map(m=>m.id),today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const [maintenance,bookings]=ids.length?await Promise.all([
  client.from("manufacturing_machine_maintenance").select("id,machine_id,starts_on,ends_on,kind,note,completed_at,evidence").in("machine_id",ids).order("starts_on",{ascending:false}).limit(200),
  client.from("manufacturing_machine_bookings").select("project_id,machine_id,planned_on,output_kg").in("machine_id",ids).gte("planned_on",today).order("planned_on").limit(200)
 ]):[null,null];
 const {status}=await searchParams,failed=Boolean(machines.error||maintenance?.error||bookings?.error),action=changeCapacity.bind(null,locale,org);
 return <main className="mx-auto grid max-w-5xl gap-5 px-4 py-8 sm:px-6">
 <Link href={root} className="underline">{t("Manufacturing workspace","उत्पादन कार्यक्षेत्र")}</Link>
 <header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"उत्पादन योजना":"Production planning"}</p><h1 className="text-3xl font-semibold">{t("Equipment and capacity planning","उपकरण और क्षमता योजना")}</h1>
 <p>{t("Daily planned output in kg, not measured telemetry. Maintenance blocks capacity until the reserved period ends and completion is recorded.","दैनिक नियोजित उत्पादन किलो में है, वास्तविक मशीन टेलीमेट्री नहीं। रखरखाव अवधि समाप्त होने और पूर्णता दर्ज होने तक क्षमता अवरुद्ध रहती है।")}</p></header>
 {status==="saved"&&<p role="status">{t("Saved","सहेजा गया")}</p>}{(status==="error"||failed)&&<p role="alert">{t("Request or loading failed. Check capacity, dates and permissions.","अनुरोध या लोड विफल। क्षमता, तारीख और अनुमति जाँचें।")}</p>}
 {member.data?.role==="owner"&&!failed&&<section className="grid gap-3 rounded-xl border border-[var(--border)] p-4"><h2 className="font-semibold text-xl">{t("Register equipment","उपकरण पंजीकृत करें")}</h2>
 <form action={action.bind(null,"register")} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="key" value={randomUUID()}/><label>{t("Unique equipment code","उपकरण कोड")}<input className="account-input" name="code" minLength={2} maxLength={50} required/></label><label>{t("Equipment name","उपकरण का नाम")}<input className="account-input" name="name" minLength={2} maxLength={120} required/></label><label>{t("Daily output capacity (kg)","दैनिक उत्पादन क्षमता (kg)")}<input className="account-input" name="capacity" type="number" min="0.001" step="0.001" required/></label><SubmitButton label={t("Register machine","मशीन पंजीकृत करें")} waiting={wait}/></form></section>}
 {!failed&&<section className="grid gap-3"><h2 className="text-xl font-semibold">{t("Equipment registry (first 100)","उपकरण रजिस्टर (पहले 100)")}</h2>{!machines.data?.length&&<p>{t("No machines registered.","कोई मशीन पंजीकृत नहीं।")}</p>}
 {(machines.data??[]).map(m=>{const upcoming=(bookings?.data??[]).filter(b=>b.machine_id===m.id),jobs=(maintenance?.data??[]).filter(x=>x.machine_id===m.id);return <article className="grid gap-4 rounded-xl border border-[var(--border)] p-4" key={m.id}><h3 className="text-lg font-semibold">{m.code} · {m.name}</h3><div className="project-facts"><div><small>{t("Planned daily capacity","नियोजित दैनिक क्षमता")}</small><strong>{m.daily_output_kg} kg / {t("day","दिन")}</strong></div><div><small>{t("Upcoming bookings shown","दिख रही आगामी बुकिंग")}</small><strong>{upcoming.length}</strong></div><div><small>{t("Open maintenance records shown","दिख रहे खुले रखरखाव रिकॉर्ड")}</small><strong>{jobs.filter(j=>!j.completed_at).length}</strong></div></div>
 <h4 className="font-semibold">{t("Upcoming bookings","आगामी बुकिंग")}</h4>{upcoming.length===0&&<p>{t("No upcoming allocations shown.","आगामी आवंटन नहीं।")}</p>}{upcoming.map(b=><Link key={b.project_id} href={root+"?project="+b.project_id} className="underline break-words">{b.planned_on} · {b.output_kg} kg · {t("Open project","परियोजना खोलें")}</Link>)}
 <h4 className="font-semibold">{t("Maintenance records","रखरखाव रिकॉर्ड")}</h4>{jobs.map(x=><div key={x.id} className="grid gap-2 border-b border-[var(--border)] pb-3"><p>{x.kind} · {x.starts_on} – {x.ends_on} · {x.completed_at?t("Completed","पूर्ण"):t("Open","खुला")}</p><p>{x.note}</p>{x.evidence&&<p>{x.evidence}</p>}{!x.completed_at&&x.starts_on<=today&&<form className="grid gap-2" action={action.bind(null,"complete")}><input type="hidden" name="key" value={x.id}/><label>{t("Completion evidence","पूर्णता प्रमाण")}<textarea className="account-input" name="evidence" minLength={5} maxLength={500} required/></label><SubmitButton label={t("Record completion","पूर्णता दर्ज करें")} waiting={wait}/></form>}</div>)}
 <form action={action.bind(null,"maintenance")} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="key" value={randomUUID()}/><input type="hidden" name="machine" value={m.id}/><label>{t("Start date","शुरुआत")}<input className="account-input" name="start" type="date" min={today} required/></label><label>{t("End date","समाप्ति")}<input className="account-input" name="end" type="date" min={today} required/></label><label>{t("Maintenance type","रखरखाव प्रकार")}<select className="account-input" name="kind">{["preventive","repair","calibration","sanitation"].map(k=><option key={k}>{k}</option>)}</select></label><label>{t("Work details","कार्य विवरण")}<textarea className="account-input" name="note" minLength={5} maxLength={500} required/></label><SubmitButton label={t("Block maintenance window","रखरखाव अवधि दर्ज करें")} waiting={wait}/></form>
 </article>})}<p className="text-sm">{t("Shows up to 200 upcoming bookings and 200 recent maintenance records across displayed machines. Database checks all records.","अधिकतम 200 आगामी बुकिंग और 200 हाल के रखरखाव रिकॉर्ड दिखते हैं। डेटाबेस सभी रिकॉर्ड जाँचता है।")}</p></section>}
 </main>;
}
