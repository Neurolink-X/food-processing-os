
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {identityClient} from "../../../../server/modules/identity/client";
import {changePlatformPermission} from "../../../../server/modules/platform/permission-actions";
import {SubmitButton} from "../../../../components/submit-button";
export const dynamic="force-dynamic";
type Access={root:boolean;overview:boolean;directory:boolean;mode:boolean;finance:boolean;business_review:boolean;export_review:boolean};
type Grant={email:string;capability:string;granted_at:string};
type Audit={email:string|null;capability:string;enabled:boolean;reason:string;occurred_at:string};
type Directory={organisations:{id:string;name:string;business_type:string|null;city:string|null}[];accounts:{id:string;email:string|null;verified:boolean;suspended:boolean}[]};
export default async function ControlCentre({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{status?:string;q?:string;page?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();
 const root="/"+locale+"/account",t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const client=await identityClient(),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect("/"+locale+"/auth/login");
 const accessResult=await client.rpc("platform_access"),access=accessResult.data as Access|null;
 if(accessResult.error||!access||!Object.values(access).some(v=>v===true))notFound();
 const search=await searchParams,term=typeof search.q==="string"?search.q.slice(0,120):"",number=Number(search.page??1),page=Number.isInteger(number)&&number>=1&&number<=1000?number:1;
 const [overview,directory,permissions]=await Promise.all([
  access.overview?client.rpc("platform_overview"):null,
  access.directory?client.rpc("platform_directory",{term,page_number:page}):null,
  access.root?client.rpc("platform_permission_records"):null
 ]);
 const metrics=overview?.data as Record<string,number>|null;
 const rows=directory?.data as Directory|null;
 const grants=permissions?.data as {grants:Grant[];audit:Audit[]}|null;
 const caps=[["overview",t("Platform overview","प्लेटफ़ॉर्म अवलोकन")],["directory",t("User and organisation directory","उपयोगकर्ता और संगठन निर्देशिका")],["mode",t("Business mode changes","व्यवसाय मोड बदलाव")],["finance",t("Financial operations","वित्तीय संचालन")],["business_review",t("Business, evidence and catalog review","व्यवसाय, प्रमाण और कैटलॉग समीक्षा")],["export_review",t("Export document review","निर्यात दस्तावेज़ समीक्षा")]];
 const labels:Record<string,string>=Object.fromEntries(caps);
 const metricLabels:Record<string,string>={organisations:t("Organisations","संगठन"),verified_accounts:t("Verified accounts","सत्यापित खाते"),pending_reviews:t("Pending reviews","लंबित समीक्षा"),purchase_orders:t("Purchase orders","खरीद ऑर्डर"),open_rfqs:t("Open RFQs","खुले RFQ"),manufacturing_projects:t("Manufacturing projects","उत्पादन परियोजनाएँ"),recalls:t("Recall records","रिकॉल रिकॉर्ड"),pending_backorders:t("Pending backorders","लंबित बैकऑर्डर"),shipments_received:t("Completed shipments","पूर्ण शिपमेंट")};
 const links=[{path:"/platform",label:t("Business mode configuration","व्यवसाय मोड सेटिंग"),show:access.mode},{path:"/billing",label:t("Commercial fees, payments and subscriptions","शुल्क, भुगतान और सदस्यता"),show:access.finance},{path:"/reviews",label:t("Organisation verification","संगठन सत्यापन"),show:access.business_review},{path:"/evidence",label:t("Supplier evidence review","आपूर्तिकर्ता प्रमाण समीक्षा"),show:access.business_review},{path:"/master-catalog",label:t("Master catalogue management","मास्टर कैटलॉग प्रबंधन"),show:access.business_review},{path:"/export-review",label:t("Export document review","निर्यात दस्तावेज़ समीक्षा"),show:access.export_review}];
 const pageHref=(n:number)=>root+"/control?"+new URLSearchParams({q:term,page:String(n)}).toString();
 return <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:px-6">
  <Link href={root} className="underline">{t("Account","खाता")}</Link>
  <header><h1 className="text-3xl font-semibold">{t("Administration centre","प्रशासन केंद्र")}</h1><p>{access.root?t("Root administrator","मुख्य प्रशासक"):t("Delegated operations only","केवल सौंपे गए संचालन")}</p></header>
  {search.status==="saved"&&<p role="status">{t("Permission updated.","अनुमति अपडेट हुई।")}</p>}
  {search.status==="error"&&<p role="alert">{t("Permission change failed. Check the verified account, scope and reason.","अनुमति परिवर्तन विफल। खाता, अधिकार और कारण जाँचें।")}</p>}
  {access.overview&&<section aria-labelledby="overview-title" className="grid gap-3"><h2 id="overview-title" className="text-xl font-semibold">{t("Actual platform records","वास्तविक प्लेटफ़ॉर्म रिकॉर्ड")}</h2><p className="text-sm">{t("Lifetime counts, not revenue or live infrastructure measurements.","कुल रिकॉर्ड संख्या, आय या लाइव इंफ्रास्ट्रक्चर माप नहीं।")}</p>{overview?.error||!metrics?<p role="alert">{t("Overview unavailable.","अवलोकन उपलब्ध नहीं।")}</p>:<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{Object.entries(metricLabels).map(([key,label])=><div key={key} className="rounded-xl border border-[var(--border)] p-3"><p className="text-sm">{label}</p><p className="text-2xl font-semibold tabular-nums">{metrics[key]??"—"}</p></div>)}</div>}</section>}
  {links.some(l=>l.show)&&<section aria-labelledby="ops-title" className="grid gap-3"><h2 id="ops-title" className="text-xl font-semibold">{t("Authorised operations","अधिकृत संचालन")}</h2><div className="grid gap-3 sm:grid-cols-2">{links.filter(l=>l.show).map(l=><Link className="workspace-link rounded-xl border border-[var(--border)] p-4 font-semibold" key={l.path} href={root+l.path}>{l.label}</Link>)}</div></section>}
  {access.directory&&<section aria-labelledby="directory-title" className="grid gap-3"><h2 id="directory-title" className="text-xl font-semibold">{t("Account and organisation directory","खाता और संगठन निर्देशिका")}</h2>
   <form method="get" className="flex flex-wrap items-end gap-2"><label className="grow">{t("Search email or organisation","ईमेल या संगठन खोजें")}<input className="account-input" name="q" maxLength={120} defaultValue={term}/></label><SubmitButton label={t("Search","खोजें")} waiting={t("Searching…","खोज रहे हैं…")}/></form>
   {directory?.error||!rows?<p role="alert">{t("Directory unavailable.","निर्देशिका उपलब्ध नहीं।")}</p>:<><h3 className="font-semibold">{t("Organisations","संगठन")}</h3>{rows.organisations.length===0&&<p>{t("No matches.","कोई परिणाम नहीं।")}</p>}{rows.organisations.slice(0,25).map(o=><article key={o.id} className="rounded border border-[var(--border)] p-3"><p className="font-semibold">{o.name}</p><p className="text-sm">{o.business_type??"—"} · {o.city??"—"}</p><p className="break-all text-xs">{o.id}</p></article>)}
   <h3 className="font-semibold">{t("User accounts","उपयोगकर्ता खाते")}</h3>{rows.accounts.length===0&&<p>{t("No matches.","कोई परिणाम नहीं।")}</p>}{rows.accounts.slice(0,25).map(u=><article key={u.id} className="rounded border border-[var(--border)] p-3"><p className="break-all">{u.email??u.id}</p><p className="text-sm">{u.verified?t("Email verified","ईमेल सत्यापित"):t("Unverified","असत्यापित")} · {u.suspended?t("Auth suspended","खाता निलंबित"):t("Not suspended","निलंबित नहीं")}</p></article>)}
   <nav aria-label={t("Directory pages","निर्देशिका पृष्ठ")} className="flex gap-3">{page>1&&<Link className="language-link" href={pageHref(page-1)}>{t("Previous","पिछला")}</Link>}<span className="self-center">{page}</span>{page<1000&&(rows.accounts.length>25||rows.organisations.length>25)&&<Link className="language-link" href={pageHref(page+1)}>{t("Next","अगला")}</Link>}</nav></>}
  </section>}
  {access.root&&<section aria-labelledby="permissions-title" className="grid gap-3 rounded-xl border border-[var(--border)] p-4"><h2 id="permissions-title" className="text-xl font-semibold">{t("Delegated permissions","सौंपे गए अधिकार")}</h2><p className="text-sm">{t("Grant only the required scope to a verified non-root account. Legacy reviewer allowlists are separate; this form cannot revoke legacy grants or create root administrators.","सत्यापित गैर-मुख्य खाते को आवश्यक अधिकार दें। पुराने समीक्षक अधिकार अलग हैं; यह फॉर्म मुख्य प्रशासक नहीं बना सकता।")}</p>
   <form action={changePlatformPermission.bind(null,locale)} className="grid gap-3"><label>{t("Verified account email","सत्यापित ईमेल")}<input type="email" name="email" className="account-input" maxLength={254} required/></label><label>{t("Permission scope","अधिकार सीमा")}<select name="cap" className="account-input" required>{caps.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label>{t("Operation","कार्रवाई")}<select name="decision" className="account-input"><option value="grant">{t("Grant","दें")}</option><option value="revoke">{t("Revoke","हटाएँ")}</option></select></label><label>{t("Audit reason","ऑडिट कारण")}<textarea name="reason" className="account-input" minLength={5} maxLength={500} required/></label><label className="flex items-start gap-2"><input name="confirm" value="yes" type="checkbox" required/>{t("Confirm this permission change","अधिकार परिवर्तन की पुष्टि करें")}</label><SubmitButton label={t("Apply permission change","अधिकार बदलाव लागू करें")} waiting={t("Saving…","सहेज रहे हैं…")}/></form>
   {permissions?.error||!grants?<p role="alert">{t("Permission records unavailable.","अधिकार रिकॉर्ड उपलब्ध नहीं।")}</p>:<><h3 className="font-semibold">{t("Recent grants (up to 100)","हाल के अधिकार (अधिकतम 100)")}</h3>{grants.grants.length===0&&<p>{t("No delegated permissions.","कोई सौंपा गया अधिकार नहीं।")}</p>}{grants.grants.map(g=><p key={g.email+":"+g.capability} className="break-all border-b border-[var(--border)] py-2 text-sm">{g.email} · {labels[g.capability]} · {g.granted_at.slice(0,10)}</p>)}<h3 className="font-semibold">{t("Recent permission audit (up to 50)","हाल का अधिकार ऑडिट (अधिकतम 50)")}</h3>{grants.audit.map((a,i)=><article key={a.occurred_at+":"+i} className="border-b border-[var(--border)] py-2 text-sm"><p className="break-all">{a.email??"—"} · {labels[a.capability]} · {a.enabled?t("Granted","दिया"):t("Revoked","हटाया")}</p><p className="break-words">{a.reason}</p><p>{a.occurred_at.slice(0,10)}</p></article>)}</>}
  </section>}
 </main>;
}
