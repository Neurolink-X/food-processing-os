import Link from "next/link";
import {randomUUID} from "node:crypto";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {identityClient} from "../../../../server/modules/identity/client";
import {recordDispute} from "../../../../server/modules/platform/dispute-actions";
import {SubmitButton} from "../../../../components/submit-button";
export const dynamic="force-dynamic";
type Review={id:string;action:string;note:string;recorded_at:string};
type Dispute={id:string;order_id:string;category:string;status:string;description:string;refund_amount_inr:number|null;opened_at:string;buyer_name:string;supplier_name:string;history:Review[]};
export default async function Disputes({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{page?:string;status?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const root="/"+locale+"/account",t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const client=await identityClient(),session=await client?.auth.getUser();if(!client||!session?.data.user?.email_confirmed_at)redirect("/"+locale+"/auth/login");
 const access=await client.rpc("can_review_disputes");if(access.error||access.data!==true)notFound();
 const q=await searchParams,n=Number(q.page??1),page=Number.isInteger(n)&&n>=1&&n<=1000?n:1;
 const result=await client.rpc("dispute_review_queue",{page_number:page}),rows=(result.data??[]) as Dispute[];
 const labels:Record<string,string>={investigating:t("Investigating","जाँच जारी"),recommend_resolution:t("Recommend resolution","समाधान सुझाएँ"),refer_external:t("Refer externally","बाहरी समीक्षा"),review_closed:t("Close review (not case)","समीक्षा बंद करें (मामला नहीं)")};
 return <main className="mx-auto grid max-w-5xl gap-4 px-4 py-8 sm:px-6"><Link href={root+"/control"} className="underline">{t("Administration centre","प्रशासन केंद्र")}</Link><h1 className="text-3xl font-semibold">{t("Independent dispute review","स्वतंत्र विवाद समीक्षा")}</h1><p>{t("Review active cases without changing payment, refund or fulfilment status. Notes are visible to the parties. Conflicted reviewers are excluded.","भुगतान या आपूर्ति की स्थिति बदले बिना मामलों की समीक्षा करें। टिप्पणियाँ दोनों पक्षों को दिखती हैं। हित-संघर्ष वाले समीक्षक शामिल नहीं हैं।")}</p>
 {q.status==="saved"&&<p role="status">{t("Review recorded","समीक्षा दर्ज")}</p>}{(result.error||q.status==="error")&&<p role="alert">{t("Review unavailable or save failed.","समीक्षा या रिकॉर्ड सहेजना विफल।")}</p>}
 {!result.error&&rows.length===0&&<p>{t("No active independent cases.","कोई सक्रिय स्वतंत्र मामला नहीं।")}</p>}
 {!result.error&&rows.slice(0,25).map(c=><article key={c.id} className="grid gap-3 rounded-xl border border-[var(--border)] p-4"><h2 className="font-semibold">{c.buyer_name} · {c.supplier_name}</h2><p>{c.category} · {c.status} · {c.opened_at.slice(0,10)}</p><p className="text-xs break-all">{c.order_id}</p><p className="break-words">{c.description}</p>{c.refund_amount_inr!==null&&<p>₹{c.refund_amount_inr}</p>}{c.history.map(h=><p key={h.id} className="break-words text-sm border-t border-[var(--border)] pt-2">{labels[h.action]??h.action} · {h.recorded_at.slice(0,10)} · {h.note}</p>)}
 <form action={recordDispute.bind(null,locale)} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="case" value={c.id}/><input type="hidden" name="key" value={randomUUID()}/><label>{t("Review action","समीक्षा कार्रवाई")}<select name="action" className="account-input">{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>{t("Evidence and recommendation","प्रमाण और सुझाव")}<textarea name="note" className="account-input" minLength={5} maxLength={1000} required/></label><SubmitButton label={t("Record review","समीक्षा दर्ज करें")} waiting={t("Saving…","सहेज रहे हैं…")}/></form></article>)}
 <nav className="flex gap-2">{page>1&&<Link href={"?page="+(page-1)} className="language-link">{t("Previous","पिछला")}</Link>}{rows.length>25&&page<1000&&<Link href={"?page="+(page+1)} className="language-link">{t("Next","अगला")}</Link>}</nav></main>;
}
