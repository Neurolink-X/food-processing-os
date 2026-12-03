import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../../locales/messages";
import {identityClient} from "../../../../../server/modules/identity/client";
import {reconcileFinance} from "../../../../../server/modules/finance/reconciliation-actions";
import {SubmitButton} from "../../../../../components/submit-button";
export const dynamic="force-dynamic";
type Item={id:string;issued_at:string;direction:"payable"|"receivable";counterparty:string;ingredient_name:string;landed_total_inr:string;confirmed_inr:string;confirmed_refunds_inr:string;unresolved_refunds_inr:string;unpaid_inr:string;invoiced:boolean};
type Statement={totals:{unpaid_purchases:string;unpaid_sales:string;refund_receivable:string;refund_payable:string};items:Item[]};
export default async function Finance({params,searchParams}:{params:Promise<{locale:string;organisationId:string}>;searchParams:Promise<{status?:string;page?:string}>}){
 const {locale,organisationId:org}=await params;if(!isLocale(locale)||!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(org))notFound();
 const root="/"+locale+"/account",t=(en:string,hi:string)=>locale==="hi"?hi:en,wait=t("Saving…","सहेज रहे हैं…");
 const client=await identityClient(),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect("/"+locale+"/auth/login");
 const member=await client.from("organisation_memberships").select("role").eq("organisation_id",org).eq("user_id",session.data.user.id).maybeSingle();
 if(member.error||!["owner","manager"].includes(member.data?.role??""))notFound();
 const {status,page:requested}=await searchParams,n=Number(requested??1),page=Number.isInteger(n)&&n>=1&&n<=1000?n:1;
 const result=await client.rpc("organisation_finance_statement",{org,page_number:page}),statement=result.data as Statement|null,items=statement?.items.slice(0,25)??[];
 const cases=items.length?await client.from("ingredient_order_cases").select("id,order_id,status,refund_amount_inr").in("order_id",items.map(i=>i.id)).eq("status","refund_confirmed").limit(100):null;
 const notes=cases?.data?.length?await client.from("ingredient_credit_notes").select("case_id,document_no,issued_on,amount_inr,evidence,acknowledged_at").in("case_id",cases.data.map(c=>c.id)):null;
 const failed=Boolean(result.error||cases?.error||notes?.error),owner=member.data?.role==="owner",action=reconcileFinance.bind(null,locale,org);
 const money=(value:string|number)=>"₹"+String(value);
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 return <main className="mx-auto grid max-w-5xl gap-5 px-4 py-8 sm:px-6"><Link className="underline" href={root+"/dashboard/"+org}>{t("Business dashboard","व्यवसाय डैशबोर्ड")}</Link>
 <h1 className="text-3xl font-semibold">{t("Order finance and reconciliation","ऑर्डर वित्त और मिलान")}</h1>
 <p>{t("Outstanding issued-order commitments and manually reconciled credits, not a statutory ledger or revenue statement. No money is moved by this workspace.","जारी ऑर्डर और मैनुअल भुगतान मिलान; यह वैधानिक खाता या आय विवरण नहीं है। यहाँ से धन नहीं भेजा जाता।")}</p>
 {status==="saved"&&<p role="status">{t("Record saved","रिकॉर्ड सहेजा गया")}</p>}{(failed||status==="error")&&<p role="alert">{t("Unable to load or save records. Check evidence, access and state.","रिकॉर्ड लोड या सहेजने में विफल। प्रमाण, अधिकार और स्थिति जाँचें।")}</p>}
 {statement&&!failed&&<><div className="grid gap-3 grid-cols-2 lg:grid-cols-4">{([[t("Unpaid purchases","अवैतनिक खरीद"),statement.totals.unpaid_purchases],[t("Unpaid sales","अवैतनिक बिक्री"),statement.totals.unpaid_sales],[t("Unresolved refund receivable","लंबित वापसी प्राप्ति"),statement.totals.refund_receivable],[t("Unresolved refund payable","लंबित वापसी देय"),statement.totals.refund_payable]]).map(([label,value])=><div key={label} className="rounded-xl border border-[var(--border)] p-3"><p className="text-sm">{label}</p><p className="font-semibold text-lg break-all">{money(value)}</p></div>)}</div>
 <h2 className="text-xl font-semibold">{t("Issued order records","जारी ऑर्डर रिकॉर्ड")}</h2>{!items.length&&<p>{t("No issued orders.","कोई जारी ऑर्डर नहीं।")}</p>}
 {items.map(i=><article key={i.id} className="grid gap-3 rounded-xl border border-[var(--border)] p-4"><h3 className="font-semibold">{i.ingredient_name} · {i.counterparty}</h3><p className="text-sm">{i.direction==="payable"?t("Purchase","खरीद"):t("Sale","बिक्री")} · {i.issued_at.slice(0,10)}</p><p className="text-xs break-all">{i.id}</p><div className="grid gap-2 sm:grid-cols-2">{[[t("Order total","ऑर्डर कुल"),i.landed_total_inr],[t("Confirmed credit","पुष्ट भुगतान"),i.confirmed_inr],[t("Unpaid commitment","अवैतनिक राशि"),i.unpaid_inr],[t("Confirmed refund","पुष्ट वापसी"),i.confirmed_refunds_inr],[t("Unresolved refunds","लंबित वापसी"),i.unresolved_refunds_inr]].map(([label,v])=><p key={label}>{label}: <strong>{money(v)}</strong></p>)}</div>
 {(cases?.data??[]).filter(c=>c.order_id===i.id).map(c=>{const note=notes?.data?.find(n=>n.case_id===c.id);return <section key={c.id} className="grid gap-2 border-t border-[var(--border)] pt-3"><h4 className="font-semibold">{t("Credit note evidence","क्रेडिट नोट प्रमाण")} · {money(c.refund_amount_inr)}</h4>
 {note?<><p className="break-words">{note.document_no} · {note.issued_on} · {money(note.amount_inr)} · {note.evidence}</p><p>{note.acknowledged_at?t("Buyer acknowledged","खरीदार ने स्वीकार किया"):t("Awaiting acknowledgement","स्वीकृति बाकी")}</p>{owner&&i.direction==="payable"&&!note.acknowledged_at&&<form action={action.bind(null,"acknowledge")}><input type="hidden" name="id" value={c.id}/><SubmitButton label={t("Acknowledge document","दस्तावेज़ स्वीकारें")} waiting={wait}/></form>}</>:i.invoiced&&owner&&i.direction==="receivable"?<form className="grid gap-2 sm:grid-cols-2" action={action.bind(null,"credit")}><input type="hidden" name="id" value={c.id}/><label>{t("External credit note number","बाहरी क्रेडिट नोट नंबर")}<input name="number" className="account-input" minLength={3} maxLength={80} required/></label><label>{t("Issue date","जारी तिथि")}<input name="date" type="date" className="account-input" max={today} required/></label><label>{t("Document evidence","दस्तावेज़ प्रमाण")}<textarea name="evidence" className="account-input" minLength={5} maxLength={500} required/></label><SubmitButton label={t("Record external credit note","बाहरी क्रेडिट नोट दर्ज करें")} waiting={wait}/></form>:<p>{t("External invoice and supplier-issued credit note required.","बाहरी चालान और आपूर्तिकर्ता द्वारा जारी क्रेडिट नोट आवश्यक।")}</p>}</section>})}
 </article>)}<nav className="flex gap-3">{page>1&&<Link className="language-link" href={"?page="+(page-1)}>{t("Previous","पिछला")}</Link>}{page<1000&&statement.items.length>25&&<Link className="language-link" href={"?page="+(page+1)}>{t("Next","अगला")}</Link>}</nav></>}
 </main>;
}
