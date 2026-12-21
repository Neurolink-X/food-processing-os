import Link from "next/link";
import {randomUUID} from "node:crypto";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {orderCaseCopy} from "../../../../locales/order-cases";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";
import {recordDispute} from "../../../../server/modules/platform/dispute-actions";
import {SubmitButton} from "../../../../components/submit-button";
export const dynamic="force-dynamic";
type Review={id:string;action:string;note:string;recorded_at:string};
type Dispute={id:string;order_id:string;category:string;status:string;description:string;refund_amount_inr:number|string|null;opened_at:string;buyer_name:string;supplier_name:string;history:Review[]};
export default async function Disputes({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{page?:string;status?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();
 const root="/"+locale+"/account",t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;
 if(!client||!session?.data.user?.email_confirmed_at||session.data.user.is_anonymous)redirect("/"+locale+"/auth/login");
 const access=await client.rpc("can_review_disputes");if(access.error||access.data!==true)notFound();
 const q=await searchParams,n=Number(q.page??1),page=Number.isInteger(n)&&n>=1&&n<=1000?n:1;
 const result=await client.rpc("dispute_review_queue",{page_number:page});
 const rows=Array.isArray(result.data)?result.data as Dispute[]:[];
 const failed=Boolean(result.error||!Array.isArray(result.data));
 const visible=rows.slice(0,25),copy=orderCaseCopy[locale];
 const categories:Record<string,string>=copy.kinds,states:Record<string,string>=copy.states;
 const labels:Record<string,string>={investigating:t("Start / continue investigation","जाँच शुरू या जारी करें"),recommend_resolution:t("Suggest a resolution","समाधान सुझाएँ"),refer_external:t("Recommend external review","बाहरी समीक्षा सुझाएँ"),review_closed:t("Finish independent review","स्वतंत्र समीक्षा पूरी करें")};
 const date=new Intl.DateTimeFormat(locale==="hi"?"hi-IN":"en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"});
 const money=new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{style:"currency",currency:"INR"});
 const href=(p:number)=>root+"/disputes?page="+p;
 return <main className="fz-dispute-page grid gap-4">
  <header className="workspace-heading fz-dispute-heading">
   <p className="journey-kicker">{t("Customer support · Order issues","ग्राहक सहायता · ऑर्डर समस्याएँ")}</p>
   <h1>{t("Order disputes","ऑर्डर विवाद")}</h1>
   <p>{t("Review reported delivery, product quality and refund problems between buyers and suppliers.","खरीदारों और सप्लायरों के बीच डिलीवरी, गुणवत्ता और धनवापसी की समस्याओं की समीक्षा करें।")}</p>
   <div className="fz-dispute-actions"><Link className="language-link" href={root+"/control"}>{t("Back to admin dashboard","प्रशासन डैशबोर्ड पर वापस")}</Link><Link className="language-link" href={href(page)}>{t("Refresh cases","मामले रीफ़्रेश करें")}</Link></div>
  </header>
  {q.status==="saved"&&<p role="status">{t("Review note saved. Order and refund status remain unchanged.","समीक्षा दर्ज हुई। ऑर्डर और धनवापसी की स्थिति नहीं बदली।")}</p>}
  {q.status==="error"&&<p role="alert">{t("Review could not be saved. Check the case, note and permissions, then try again.","समीक्षा दर्ज नहीं हुई। मामला, टिप्पणी और अनुमति जाँचें।")}</p>}
  <section aria-labelledby="dispute-queue-title" className="fz-dispute-queue grid gap-3">
   <div className="fz-dispute-queue-head"><div><h2 id="dispute-queue-title">{t("Cases awaiting review","समीक्षा के लिए मामले")}</h2><p>{t("Open issues and disputed refund receipts that you are eligible to review.","खुले मामले और विवादित धनवापसी, जिनकी समीक्षा की अनुमति है।")}</p></div>{!failed&&<span className="fz-dispute-count">{visible.length} {t("on this page","इस पृष्ठ पर")}</span>}</div>
   {failed?<div role="alert" className="fz-dispute-empty"><h3>{t("Cases could not be loaded","मामले लोड नहीं हुए")}</h3><p>{t("The queue is temporarily unavailable. No case count is being shown.","सूची अस्थायी रूप से उपलब्ध नहीं है। कोई अनुमानित संख्या नहीं दिखाई गई है।")}</p><Link className="language-link" href={href(page)}>{t("Try again","फिर प्रयास करें")}</Link></div>:visible.length===0?<div className="fz-dispute-empty"><span className="fz-dispute-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M8 12l3 3 5-6"/><circle cx="12" cy="12" r="9"/></svg></span><h3>{page===1?t("No eligible open disputes","कोई योग्य खुला विवाद नहीं"):t("No cases on this page","इस पृष्ठ पर कोई मामला नहीं")}</h3><p>{t("When a buyer reports an eligible order issue, it will appear here. No action is needed right now. Cases involving your own organisation are excluded.","जब खरीदार योग्य ऑर्डर समस्या दर्ज करेगा, वह यहाँ दिखाई देगी। अभी कोई कार्रवाई आवश्यक नहीं है। अपने संगठन के मामले शामिल नहीं हैं।")}</p>{page>1&&<Link className="language-link" href={href(1)}>{t("First page","पहला पृष्ठ")}</Link>}</div>:visible.map(c=><article key={c.id} className="fz-dispute-case grid gap-3">
    <div><p className="fz-dispute-state">{states[c.status]??c.status}</p><h3>{categories[c.category]??c.category}</h3><p>{t("Reported","दर्ज")}: {date.format(new Date(c.opened_at))}</p></div>
    <dl className="fz-dispute-parties"><div><dt>{t("Buyer","खरीदार")}</dt><dd>{c.buyer_name}</dd></div><div><dt>{t("Supplier","सप्लायर")}</dt><dd>{c.supplier_name}</dd></div><div><dt>{t("Order reference","ऑर्डर संदर्भ")}</dt><dd className="break-all">{c.order_id}</dd></div>{c.refund_amount_inr!==null&&<div><dt>{t("Recorded refund amount","दर्ज धनवापसी राशि")}</dt><dd>{money.format(Number(c.refund_amount_inr))}</dd></div>}</dl>
    <section><h4>{t("Reported issue","दर्ज समस्या")}</h4><p className="whitespace-pre-wrap break-words">{c.description}</p></section>
    <details className="fz-dispute-details"><summary>{t("Recent review notes","हाल की समीक्षा टिप्पणियाँ")} ({c.history.length})</summary>{c.history.length===0?<p>{t("No review notes recorded.","कोई समीक्षा टिप्पणी दर्ज नहीं है।")}</p>:c.history.map(h=><div key={h.id} className="fz-dispute-note"><strong>{labels[h.action]??h.action}</strong><small>{date.format(new Date(h.recorded_at))}</small><p className="whitespace-pre-wrap break-words">{h.note}</p></div>)}</details>
    <details className="fz-dispute-details"><summary>{t("Add a review note","समीक्षा टिप्पणी जोड़ें")}</summary><form action={recordDispute.bind(null,locale)} className="grid gap-3"><input type="hidden" name="case" value={c.id}/><input type="hidden" name="key" value={randomUUID()}/><input type="hidden" name="page" value={page}/><label>{t("Review action","समीक्षा कार्रवाई")}<select name="action" className="account-input" required defaultValue=""><option value="" disabled>{t("Select an action","कार्रवाई चुनें")}</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>{t("Findings and next steps","निष्कर्ष और अगले कदम")}<textarea name="note" className="account-input" minLength={5} maxLength={1000} required/></label><p className="text-sm">{t("Both parties can read this note. Do not include passwords, bank credentials or unrelated personal details. Finishing the review does not close the order case.","दोनों पक्ष टिप्पणी पढ़ सकते हैं। पासवर्ड, बैंक की गोपनीय जानकारी या असंबंधित निजी विवरण न लिखें। समीक्षा पूरी करने से ऑर्डर मामला बंद नहीं होता।")}</p><label className="fz-dispute-confirm"><input type="checkbox" name="confirm" value="yes" required/>{t("I understand this note is shared with both parties.","मैं समझता हूँ कि टिप्पणी दोनों पक्षों को दिखेगी।")}</label><SubmitButton label={t("Save review note","समीक्षा टिप्पणी सहेजें")} waiting={t("Saving…","सहेज रहे हैं…")}/></form></details>
   </article>)}
   {!failed&&(page>1||rows.length>25)&&<nav aria-label={t("Dispute pages","विवाद पृष्ठ")} className="fz-dispute-actions">{page>1&&<Link href={href(page-1)} className="language-link">{t("Previous","पिछला")}</Link>}<span>{t("Page","पृष्ठ")} {page}</span>{rows.length>25&&page<1000&&<Link href={href(page+1)} className="language-link">{t("Next","अगला")}</Link>}</nav>}
  </section>
  <details className="fz-dispute-details fz-dispute-help"><summary>{t("How does dispute review work?","विवाद समीक्षा कैसे काम करती है?")}</summary><ol><li>{t("A buyer reports an issue from an order.","खरीदार ऑर्डर से समस्या दर्ज करता है।")}</li><li>{t("An independent reviewer examines the reported facts and records a recommendation.","स्वतंत्र समीक्षक जानकारी जाँचकर सुझाव दर्ज करता है।")}</li><li>{t("Authorized order and finance workflows handle case decisions, refunds and fulfilment. This page only records review notes.","अधिकृत ऑर्डर और वित्त प्रक्रिया निर्णय, धनवापसी और डिलीवरी संभालती है। यह पृष्ठ केवल समीक्षा टिप्पणी दर्ज करता है।")}</li></ol></details>
 </main>;
}
