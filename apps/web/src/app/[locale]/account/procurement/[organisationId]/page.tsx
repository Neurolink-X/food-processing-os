import {ProcurementSchedules,type Schedule,type ScheduleSource,type Occurrence} from "../../../../../components/procurement-schedules";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../../locales/messages";
import {identityClient,verifiedSession} from "../../../../../server/modules/identity/client";
import {changeProcurement} from "../../../../../server/modules/procurement/control-actions";
import {SubmitButton} from "../../../../../components/submit-button";
export const dynamic="force-dynamic";
type Summary={approval_required:boolean;monthly_limit_inr:string|null;committed_inr:string;remaining_inr:string|null};
type Approval={rfq_id:string;revision:number;amount_inr:number;requested_by:string;decision:string;decision_note:string|null;order_id:string|null};
export default async function Procurement({params,searchParams}:{params:Promise<{locale:string;organisationId:string}>;searchParams:Promise<{status?:string}>}){
 const {locale,organisationId:org}=await params;
 if(!isLocale(locale))notFound();
 const root="/"+locale+"/account",hi=locale==="hi",t=(en:string,hindi:string)=>hi?hindi:en;
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;
 if(!client||!session?.data.user?.email_confirmed_at)redirect("/"+locale+"/auth/login");
 if(!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(org))notFound();
 const membership=await client.from("organisation_memberships").select("role").eq("organisation_id",org).eq("user_id",session.data.user.id).maybeSingle();
 if(membership.error)return <main className="p-6"><p role="alert">{t("Could not verify membership.","सदस्यता सत्यापित नहीं हुई।")}</p></main>;
 const owner=membership.data?.role==="owner";
 if(!owner&&membership.data?.role!=="manager")notFound();
 const status=(await searchParams).status;
 const [summary,approvals,saved,requests]=await Promise.all([
  client.rpc("procurement_summary",{buyer:org}),
  client.from("procurement_approvals").select("rfq_id,revision,amount_inr,requested_by,decision,decision_note,order_id").eq("buyer_id",org).order("requested_at",{ascending:false}).limit(50),
  client.from("procurement_saved_suppliers").select("supplier_id,supplier_name,source_rfq").eq("buyer_id",org).order("saved_at",{ascending:false}).limit(100),
  client.from("ingredient_rfqs").select("id,ingredient_name,supplier_name,supplier_id,status,needed_by").eq("buyer_id",org).order("created_at",{ascending:false}).limit(30)
 ]);
 const [scheduleResult,sourceResult,occurrenceResult]=await Promise.all([
  client.from("ingredient_procurement_schedules").select("id,quantity_kg,delivery_city,interval_days,lead_days,next_on,enabled,source_order_id,automatic_actor,last_automatic_attempt,last_automatic_error").eq("buyer_id",org).order("next_on").limit(50),
  client.from("ingredient_purchase_orders").select("id,ingredient_name,supplier_name,quantity_kg").eq("buyer_id",org).order("issued_at",{ascending:false}).limit(100),
  client.from("ingredient_procurement_occurrences").select("schedule_id,scheduled_on,rfq_id,ingredient_procurement_schedules!inner(buyer_id)").eq("ingredient_procurement_schedules.buyer_id",org).order("scheduled_on",{ascending:false}).limit(100)
 ]);
 const data=summary.data as Summary|null;
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const quoteRows=await Promise.all((requests.data??[]).filter(r=>r.status==="open"&&r.needed_by>=today).map(async r=>({r,q:await client.from("ingredient_quote_revisions").select("revision,landed_total_inr,valid_through").eq("rfq_id",r.id).order("revision",{ascending:false}).limit(1).maybeSingle()})));
 const failed=Boolean(summary.error||!data||approvals.error||saved.error||requests.error||quoteRows.some(x=>x.q.error));
 const rows=(approvals.data??[]) as Approval[];
 const wait=t("Saving…","सहेज रहे हैं…");
 const approvalLabels:Record<string,string>={pending:t("Pending","लंबित"),approved:t("Approved","स्वीकृत"),rejected:t("Rejected","अस्वीकृत")};
 const approvalLabel=(value:string)=>approvalLabels[value]??value;
 return <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:px-6">
  <Link href={root+"/dashboard/"+org} className="underline">{t("Back to dashboard","डैशबोर्ड पर लौटें")}</Link>
  <header className="workspace-heading"><p className="journey-kicker">{t("Purchasing controls","खरीद नियंत्रण")}</p><h1 className="text-3xl font-semibold">{t("Procurement controls","खरीद नियंत्रण")}</h1><p className="mt-2">{t("Independent quote approval and monthly INR purchase commitments. Not a cash or accounting balance.","स्वतंत्र कोटेशन स्वीकृति और मासिक खरीद प्रतिबद्धता। यह नकद या लेखा शेष नहीं है।")}</p></header>
  {status==="saved"&&<p role="status">{t("Record saved.","रिकॉर्ड सहेजा गया।")}</p>}
  {(status==="error"||failed)&&<p role="alert">{t("Request failed or data could not load. Check permissions, quote validity and budget; reload before retrying.","अनुरोध विफल या डेटा उपलब्ध नहीं। अनुमति, कोटेशन वैधता और बजट जाँचें।")}</p>}
  {!failed&&data&&<><nav className="detail-nav" aria-label={t("Procurement sections","खरीद अनुभाग")}><a href="#budget-title">{t("Budget","बजट")}</a><a href="#quote-title">{t("Quotations","कोटेशन")}</a><a href="#approval-title">{t("Approvals","स्वीकृतियाँ")}</a><a href="#saved-title">{t("Saved suppliers","आपूर्तिकर्ता")}</a></nav>
   <section className="grid gap-3 rounded-xl border border-[var(--border)] p-4" aria-labelledby="budget-title">
    <h2 id="budget-title" className="text-xl font-semibold">{t("Monthly procurement budget","मासिक खरीद बजट")}</h2>
    <div className="dashboard-metrics">
     {[[t("Limit","सीमा"),data.monthly_limit_inr],[t("Issued orders","जारी ऑर्डर"),data.committed_inr],[t("Remaining","शेष"),data.remaining_inr]].map(([label,value])=><div key={label} className="metric-card"><p>{label}</p><p className="break-all text-lg font-semibold">{value===null?t("Not capped","असीमित"):"₹"+value}</p></div>)}
    </div>
    <p>{data.approval_required?t("Independent approval required for every new order.","हर नए ऑर्डर के लिए स्वतंत्र स्वीकृति आवश्यक।"):t("Independent approval is optional.","स्वतंत्र स्वीकृति वैकल्पिक है।")}</p>
    <p className="text-sm">{t("All issued ingredient orders in the current India-time calendar month count, including cancelled orders. A blank limit disables the cap. Changes apply to new orders.","वर्तमान भारतीय कैलेंडर माह के सभी जारी सामग्री ऑर्डर गिने जाते हैं। खाली सीमा बजट प्रतिबंध हटाती है।")}</p>
    {owner&&<form action={changeProcurement.bind(null,locale,org,"configure")} className="grid gap-3">
     <label>{t("Monthly limit (INR)","मासिक सीमा (INR)")}<input className="account-input" name="cap" inputMode="decimal" maxLength={25} defaultValue={data.monthly_limit_inr??""}/></label>
     <label className="flex items-start gap-2"><input type="checkbox" name="approval" value="yes" defaultChecked={data.approval_required}/>{t("Require another owner to approve a submitted quote; a manager may submit.","प्रबंधक अनुरोध भेज सकता है; अलग मालिक की स्वीकृति आवश्यक है।")}</label>
     <SubmitButton label={t("Save procurement policy","खरीद नीति सहेजें")} waiting={wait}/>
    </form>}
   </section>
   {scheduleResult.error||sourceResult.error||occurrenceResult.error?<p role="alert">{t("Recurring schedules could not load.","नियमित योजनाएँ उपलब्ध नहीं हैं।")}</p>:<ProcurementSchedules locale={locale} org={org} owner={owner} today={today} schedules={(scheduleResult.data??[]) as Schedule[]} sources={(sourceResult.data??[]) as ScheduleSource[]} occurrences={(occurrenceResult.data??[]) as Occurrence[]}/>}
   <section className="grid gap-3" aria-labelledby="quote-title"><h2 id="quote-title" className="text-xl font-semibold">{t("Current quotations","वर्तमान कोटेशन")}</h2>
    <p className="text-sm">{t("Showing up to 30 recent RFQs. Submit a current quote for independent owner review. Changed quotes require a new approval.","हाल के अधिकतम 30 RFQ। वर्तमान कोटेशन स्वीकृति के लिए भेजें। बदले कोटेशन के लिए नई स्वीकृति चाहिए।")}</p>
    {quoteRows.filter(x=>x.q.data&&x.q.data.valid_through>=today).length===0&&<p>{t("No current quotations in these recent requests.","इन अनुरोधों में वर्तमान कोटेशन नहीं हैं।")}</p>}
    {quoteRows.map(({r,q})=>{
      const quote=q.data;if(!quote||quote.valid_through<today)return null;
      const approval=rows.find(a=>a.rfq_id===r.id&&a.revision===quote.revision);
      return <article key={r.id} className="grid gap-2 rounded-xl border border-[var(--border)] p-4">
       <Link className="font-semibold underline" href={root+"/rfqs?request="+r.id}>{r.ingredient_name} · {r.supplier_name??r.supplier_id}</Link>
       <p>₹{quote.landed_total_inr} · {t("Revision","संस्करण")} {quote.revision} · {quote.valid_through}</p>
       {approval?<p>{approvalLabel(approval.decision)}</p>:<form action={changeProcurement.bind(null,locale,org,"request")}><input type="hidden" name="request" value={r.id}/><input type="hidden" name="revision" value={quote.revision}/><SubmitButton label={t("Request approval","स्वीकृति का अनुरोध")} waiting={wait}/></form>}
      </article>;
    })}
    <Link className="underline" href={root+"/rfqs"}>{t("Open RFQs","RFQ खोलें")}</Link>
    {owner&&<Link className="underline" href={root+"/checkout?org="+org}>{t("Open negotiated checkout","खरीद चेकआउट खोलें")}</Link>}
   </section>
   <section className="grid gap-3" aria-labelledby="approval-title"><h2 id="approval-title" className="text-xl font-semibold">{t("Approval history","स्वीकृति इतिहास")}</h2>
    {rows.length===0&&<p>{t("No approval records yet.","अभी स्वीकृति रिकॉर्ड नहीं हैं।")}</p>}
    {rows.map(a=><article key={a.rfq_id+":"+a.revision} className="grid gap-2 rounded-xl border border-[var(--border)] p-4">
     <Link className="underline break-all" href={root+"/rfqs?request="+a.rfq_id}>{requests.data?.find(r=>r.id===a.rfq_id)?.ingredient_name??a.rfq_id}</Link>
     <p>₹{a.amount_inr} · {t("Revision","संस्करण")} {a.revision} · {approvalLabel(a.decision)}</p>
     {a.decision_note&&<p className="break-words">{a.decision_note}</p>}
     {a.order_id&&<p>{t("Linked to issued order","जारी ऑर्डर से जुड़ा")}</p>}
     {owner&&a.decision==="pending"&&a.requested_by!==session.data.user!.id&&<div className="grid gap-3 sm:grid-cols-2">{(["approve","reject"] as const).map(command=><form key={command} action={changeProcurement.bind(null,locale,org,command)} className="grid gap-2">
      <input type="hidden" name="request" value={a.rfq_id}/><input type="hidden" name="revision" value={a.revision}/>
      <label>{command==="approve"?t("Approval reason","स्वीकृति कारण"):t("Rejection reason","अस्वीकृति कारण")}<textarea className="account-input" name="note" required minLength={3} maxLength={500}/></label>
      <SubmitButton label={command==="approve"?t("Approve quotation","कोटेशन स्वीकारें"):t("Reject quotation","कोटेशन अस्वीकारें")} waiting={wait}/>
     </form>)}</div>}
    </article>)}
   </section>
   <section className="grid gap-3" aria-labelledby="saved-title"><h2 id="saved-title" className="text-xl font-semibold">{t("Saved suppliers","सहेजे गए आपूर्तिकर्ता")}</h2>
    <p className="text-sm">{t("Saved from previous RFQs. A saved supplier is not a guarantee of current eligibility.","पिछले RFQ से सहेजे गए। यह वर्तमान पात्रता की गारंटी नहीं है।")}</p>
    {(saved.data??[]).length===0&&<p>{t("No saved suppliers.","कोई सहेजा गया आपूर्तिकर्ता नहीं।")}</p>}
    {(saved.data??[]).map(s=><article key={s.supplier_id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-[var(--border)] p-3"><Link className="underline" href={root+"/rfqs?request="+s.source_rfq}>{s.supplier_name}</Link><form action={changeProcurement.bind(null,locale,org,"remove")}><input type="hidden" name="request" value={s.source_rfq}/><SubmitButton label={t("Remove","हटाएँ")} waiting={wait}/></form></article>)}
    <h3 className="font-semibold">{t("Save from recent requests","हाल के अनुरोधों से सहेजें")}</h3>
    {[...new Map((requests.data??[]).map(r=>[r.supplier_id,r])).values()].filter(r=>!saved.data?.some(s=>s.supplier_id===r.supplier_id)).map(r=><form key={r.supplier_id} action={changeProcurement.bind(null,locale,org,"save")} className="flex flex-wrap items-center justify-between gap-3 rounded border border-[var(--border)] p-3"><span>{r.supplier_name??r.supplier_id}</span><input type="hidden" name="request" value={r.id}/><SubmitButton label={t("Save supplier","आपूर्तिकर्ता सहेजें")} waiting={wait}/></form>)}
   </section>
  </>}
 </main>;
}
