import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {settlementCopy} from "../../../../locales/export-settlement";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";
import {updateExport} from "../../../../server/modules/trade/actions";
import {SubmitButton} from "../../../../components/submit-button";
import {ExportReviewStatus,type ExportReview} from "../../../../components/export-settlement";
export const dynamic="force-dynamic";
export default async function ExportReviews({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{status?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=settlementCopy[locale],root=`/${locale}`;
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 if(!(await client.rpc("can_review_export_documents")).data)notFound();
 const docs=await client.from("export_document_references").select("id,enquiry_id,document_kind,reference,issuer,issued_on").order("recorded_at",{ascending:false}).limit(100);
 const ids=(docs.data??[]).map(d=>d.id);
 const reviews=ids.length?await client.from("export_document_reviews").select("document_id,revision,decision,evidence_note,reviewed_at").in("document_id",ids).order("revision",{ascending:false}).limit(1000):null;
 const incomplete=Boolean(reviews?.error||(reviews?.data?.length??0)>=1000);
 const {status}=await searchParams;
 return <main className="mx-auto grid max-w-4xl gap-4 px-6 py-12"><Link className="underline" href={root+"/account"}>{c.back}</Link><header className="workspace-heading"><p className="journey-kicker">{locale==="hi"?"निर्यात अनुपालन रिकॉर्ड":"Export compliance records"}</p><h1 className="text-3xl font-semibold">{c.reviewTitle}</h1><p>{c.reviewNotice}</p><p className="text-sm">{c.limit}</p></header>
 {status==="saved"&&<p role="status">{c.saved}</p>}{(status==="error"||docs.error||incomplete)&&<p role="alert">{c.error}</p>}
 {!docs.error&&!(docs.data??[]).length&&<p>{c.empty}</p>}
 {(docs.data??[]).map(d=>{const history=((reviews?.data??[]) as ExportReview[]).filter(r=>r.document_id===d.id);return <article key={d.id} className="grid gap-3 rounded border border-[var(--border)] p-4"><h2 className="font-semibold">{d.document_kind}</h2><div className="project-facts"><div><small>{locale==="hi"?"संदर्भ":"Reference"}</small><strong>{d.reference}</strong></div><div><small>{locale==="hi"?"जारीकर्ता":"Issuer"}</small><strong>{d.issuer}</strong></div><div><small>{locale==="hi"?"जारी तारीख":"Issued on"}</small><strong>{d.issued_on}</strong></div></div>{!incomplete&&<ExportReviewStatus locale={locale} reviews={history}/>} {!incomplete&&<form action={updateExport.bind(null,locale,"review")} className="grid gap-2"><input type="hidden" name="enquiry" value={d.enquiry_id}/><input type="hidden" name="document_id" value={d.id}/><input type="hidden" name="revision" value={history[0]?.revision??0}/><label>{c.outcome}<select name="outcome" className="account-input"><option value="accepted">{c.accepted}</option><option value="rejected">{c.rejected}</option>{history[0]?.decision==="accepted"&&<option value="withdrawn">{c.withdrawn}</option>}</select></label><label>{c.evidence}<textarea className="account-input p-3" name="evidence" minLength={10} maxLength={1000} required/></label><SubmitButton label={c.save} waiting={c.wait}/></form>}</article>})}
 </main>;
}
