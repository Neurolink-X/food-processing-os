import Link from "next/link";
import {randomUUID} from "node:crypto";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../../../locales/messages";
import {identityClient,verifiedSession} from "../../../../../../server/modules/identity/client";
import {updateLaboratory} from "../../../../../../server/modules/quality/laboratory-actions";
import {SubmitButton} from "../../../../../../components/submit-button";
export const dynamic="force-dynamic";
export default async function Laboratory({params,searchParams}:{params:Promise<{locale:string;requestId:string}>;searchParams:Promise<{status?:string}>}){
 const {locale,requestId:id}=await params;if(!isLocale(locale)||!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id))notFound();
 const root="/"+locale,t=(en:string,hi:string)=>locale==="hi"?hi:en,wait=t("Saving…","सहेज रहे हैं…");
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const [request,members,samples]=await Promise.all([
 client.from("industry_service_requests").select("id,buyer_id,provider_id,subject,quantity,status,kind").eq("id",id).maybeSingle(),
 client.from("organisation_memberships").select("organisation_id,role").eq("user_id",session.data.user.id),
 client.from("laboratory_samples").select("id,sample_code,batch_reference,collected_at,collection_note,received_at,intake_evidence").eq("request_id",id).order("sample_code").limit(100)
 ]);
 const p=request.data;if(request.error||!p||p.kind!=="laboratory")notFound();
 const roles=new Map((members.data??[]).map(m=>[m.organisation_id,m.role])),buyer=roles.get(p.buyer_id),provider=roles.get(p.provider_id);
 const buyerEdit=!provider&&["owner","manager"].includes(buyer??""),providerEdit=!buyer&&["owner","manager"].includes(provider??"");
 const ids=(samples.data??[]).map(s=>s.id);
 const results=ids.length?await client.from("laboratory_results").select("id,sample_id,analyte,method,measured_value,unit,lower_limit,upper_limit,outcome,report_reference,tested_at").in("sample_id",ids).order("tested_at").limit(500):null;
 const resultIds=(results?.data??[]).map(r=>r.id);
 const capa=resultIds.length?await client.from("laboratory_corrective_actions").select("result_id,cause,action_plan,due_on,evidence,completed_at,verification_note,verified_at").in("result_id",resultIds):null;
 const failed=Boolean(members.error||samples.error||results?.error||capa?.error),{status}=await searchParams,action=updateLaboratory.bind(null,locale,id);
 const date=new Intl.DateTimeFormat(locale==="hi"?"hi-IN":"en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"});
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const input=(name:string,label:string,min=2,max=120)=><label>{label}<input name={name} className="account-input" minLength={min} maxLength={max} required/></label>;
 const note=(name:string,label:string)=><label>{label}<textarea name={name} className="account-input" minLength={5} maxLength={1000} required/></label>;
 const when=(label:string)=><label>{label} (IST)<input name="date" className="account-input" type="datetime-local" step="1" required/></label>;
 const submit=(en:string,hi:string)=><SubmitButton label={t(en,hi)} waiting={wait}/>;
 return <main className="mx-auto grid max-w-5xl gap-5 px-4 py-8 sm:px-6"><Link href={root+"/account/services"} className="underline">{t("Service requests","सेवा अनुरोध")}</Link>
 <header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"प्रयोगशाला संचालन":"Laboratory operations"}</p><h1 className="text-3xl font-semibold">{t("Laboratory evidence and corrective actions","प्रयोगशाला प्रमाण और सुधारात्मक कार्रवाई")}</h1><p>{p.subject} · {p.status} · {p.quantity} {t("requested samples","अनुरोधित नमूने")}</p></header>
 <p>{t("Limits and methods are declared by the laboratory. Within-limit is not regulatory approval, accreditation or batch release. All quality release decisions remain separate.","सीमाएँ और विधियाँ प्रयोगशाला द्वारा दर्ज हैं। सीमा के भीतर होना नियामक स्वीकृति या बैच रिलीज़ नहीं है।")}</p>
 {status==="saved"&&<p role="status">{t("Saved","सहेजा गया")}</p>}{(status==="error"||failed)&&<p role="alert">{t("Unable to save or load evidence. Check state, dates and permissions.","प्रमाण सहेजने या लोड करने में विफल। स्थिति, तिथि और अनुमति जाँचें।")}</p>}
 {!failed&&buyerEdit&&["accepted","received"].includes(p.status)&&(samples.data?.length??0)<p.quantity&&<section className="grid gap-3 rounded-xl border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{t("Register collected sample","एकत्र नमूना दर्ज करें")}</h2>
 <form action={action.bind(null,"sample")} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="key" value={randomUUID()}/>{input("code",t("Sample code","नमूना कोड"),2,80)}{input("batch",t("Batch reference","बैच संदर्भ"))}{when(t("Collection time","संग्रह समय"))}{note("note",t("Collection evidence","संग्रह प्रमाण"))}{submit("Register sample","नमूना दर्ज करें")}</form></section>}
 {!failed&&(samples.data??[]).map(s=><article key={s.id} className="grid gap-3 rounded-xl border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{s.sample_code} · {s.batch_reference}</h2><div className="project-facts"><div><small>{t("Collected at","संग्रह समय")}</small><strong>{date.format(new Date(s.collected_at))}</strong></div><div><small>{t("Intake status","प्राप्ति स्थिति")}</small><strong>{s.received_at?t("Received","प्राप्त"):t("Awaiting receipt","प्राप्ति बाकी")}</strong></div></div><p>{s.collection_note}</p>
 {s.received_at?<p>{t("Received","प्राप्त")} · {date.format(new Date(s.received_at))} · {s.intake_evidence}</p>:providerEdit&&p.status==="received"?<form action={action.bind(null,"receive")} className="grid gap-2"><input type="hidden" name="key" value={s.id}/>{when(t("Receipt time","प्राप्ति समय"))}{note("note",t("Intake evidence","प्राप्ति प्रमाण"))}{submit("Confirm sample intake","नमूना प्राप्ति पुष्टि")}</form>:<p>{t("Awaiting sample receipt","नमूना प्राप्ति बाकी")}</p>}
 {(results?.data??[]).filter(r=>r.sample_id===s.id).map(r=>{const x=capa?.data?.find(a=>a.result_id===r.id);return <section key={r.id} className="grid gap-2 border-t border-[var(--border)] pt-3"><h3 className="font-semibold">{r.analyte} · {r.measured_value} {r.unit}</h3><p>{r.method} · {r.report_reference} · {date.format(new Date(r.tested_at))}</p><p className="quality-reading">{t("Declared limits","घोषित सीमाएँ")}: {r.lower_limit??"—"} – {r.upper_limit??"—"} · {r.outcome==="outside_limit"?t("Outside limit","सीमा से बाहर"):r.outcome==="within_limit"?t("Within limit","सीमा के भीतर"):t("Unassessed","अमूल्यांकित")}</p>
 {r.outcome==="outside_limit"&&<div className="grid gap-2 rounded border border-[var(--border)] p-3"><h4 className="font-semibold">CAPA</h4>{x?<><p>{x.cause} · {x.action_plan} · {x.due_on}</p>{x.evidence&&<p>{x.evidence}</p>}{x.verification_note&&<p>{x.verification_note}</p>}<p>{x.verified_at?t("Independently verified","स्वतंत्र सत्यापित"):x.completed_at?t("Awaiting buyer verification","खरीदार सत्यापन बाकी"):t("Action open","कार्रवाई खुली")}</p></>:<p>{t("Corrective action not yet recorded","सुधारात्मक कार्रवाई बाकी")}</p>}
 {!x&&providerEdit&&<form action={action.bind(null,"open")} className="grid gap-2"><input type="hidden" name="key" value={r.id}/>{note("cause",t("Root cause","मूल कारण"))}{note("plan",t("Action plan","कार्य योजना"))}<label>{t("Deadline","अंतिम तिथि")}<input type="date" name="deadline" className="account-input" min={today} required/></label>{submit("Open corrective action","सुधारात्मक कार्रवाई शुरू करें")}</form>}
 {x&&!x.completed_at&&providerEdit&&<form action={action.bind(null,"complete")} className="grid gap-2"><input type="hidden" name="key" value={r.id}/>{note("note",t("Completion evidence","पूर्णता प्रमाण"))}{submit("Record action completion","कार्रवाई पूर्णता दर्ज करें")}</form>}
 {x?.completed_at&&!x.verified_at&&buyerEdit&&buyer==="owner"&&<form action={action.bind(null,"verify")} className="grid gap-2"><input type="hidden" name="key" value={r.id}/>{note("note",t("Independent verification evidence","स्वतंत्र सत्यापन प्रमाण"))}{submit("Verify action","कार्रवाई सत्यापित करें")}</form>}</div>}</section>})}
 {s.received_at&&providerEdit&&p.status==="received"&&<form action={action.bind(null,"result")} className="grid gap-3 sm:grid-cols-2 border-t border-[var(--border)] pt-3"><input type="hidden" name="key" value={randomUUID()}/><input type="hidden" name="sample" value={s.id}/>{input("analyte",t("Analyte","परीक्षण घटक"))}{input("method",t("Test method","परीक्षण विधि"),3,200)}
 <label>{t("Measured value","मापा मान")}<input type="number" step="any" name="reading" className="account-input" required/></label>{input("unit",t("Measurement unit","मापन इकाई"),1,40)}
 <label>{t("Lower limit (optional)","न्यूनतम सीमा (वैकल्पिक)")}<input type="number" step="any" name="min" className="account-input"/></label><label>{t("Upper limit (optional)","अधिकतम सीमा (वैकल्पिक)")}<input type="number" step="any" name="max" className="account-input"/></label>{when(t("Test time","परीक्षण समय"))}{input("reference",t("Report reference","रिपोर्ट संदर्भ"),3,150)}{submit("Record measured result","मापा परिणाम दर्ज करें")}</form>}
 </article>)}
 {!failed&&!samples.data?.length&&<p>{t("No sample evidence registered.","कोई नमूना प्रमाण दर्ज नहीं है।")}</p>}<p className="text-sm">{t("Displays up to 100 samples and 500 measured results. Request completion is still recorded in the service workspace.","अधिकतम 100 नमूने और 500 मापे परिणाम दिखते हैं। अनुरोध पूर्णता सेवा कार्यक्षेत्र में दर्ज होती है।")}</p>
 </main>;
}
