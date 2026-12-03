import {PublicBusinessDirectory} from "../../../components/public-business-directory";
import {matchSearch} from "../../../lib/discovery-search";
import {PageEditorial} from "../../../components/page-editorial";
import {DirectoryMasthead} from "../../../components/directory-masthead";
import Link from "next/link";
import {labelStudioCopy} from "../../../locales/label-studio";
import {publicBusinessMode} from "../../../server/modules/platform/mode-read";
import {notFound} from "next/navigation";
import {createClient} from "@supabase/supabase-js";
import {isLocale} from "../../../locales/messages";
import {manufacturingCopy} from "../../../locales/manufacturing";
export const dynamic="force-dynamic";
export default async function Manufacturers({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{q?:string;kind?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=manufacturingCopy[locale],t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const result=url&&key?await createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).rpc("manufacturer_directory"):null;
 const mode=await publicBusinessMode();
 const paramsQuery=await searchParams,requestKind=paramsQuery.kind==="private_label"?"private_label":"contract",query=paramsQuery.q,q=typeof query==="string"?query.trim().slice(0,120):"";
 const all:{id:string;name:string;city:string;region:string}[]=result?.data??[];
 const rows=all.filter(row=>matchSearch(q,[row.name,row.city??"",row.region??""]));
 return <main className="site-shell public-page maker-directory"><DirectoryMasthead locale={locale} title={c.directory} description={c.eligibility} eyebrow={locale==="hi"?"निर्माण नेटवर्क":"Manufacturing network"} visual="manufacturing" quoteKind={requestKind==="private_label"?"private-label":"manufacturing"}/><details className="text-sm text-[var(--muted)]"><summary>{locale==="hi"?"डायरेक्टरी के बारे में":"About this directory"}</summary><p className="mt-2">{c.limit}</p></details>
 <form method="get" className="directory-search"><input type="hidden" name="kind" value={requestKind}/><label className="grid gap-1"><span>{locale==="hi"?"निर्माता या स्थान":"Manufacturer name or location"}</span><input className="account-input" type="search" name="q" maxLength={120} defaultValue={q}/></label><button className="language-link home-primary" type="submit">{locale==="hi"?"खोजें":"Search"}</button>{q&&<Link className="language-link" href={"/"+locale+"/manufacturers?kind="+requestKind}>{locale==="hi"?"साफ़ करें":"Clear"}</Link>}</form><p className="text-sm text-[var(--muted)]">{locale==="hi"?"खोज अधिकतम 100 प्रकाशित निर्माताओं पर लागू है।":"Search applies to the current directory of up to 100 eligible manufacturers."}</p>
 <nav className="workflow-rail" aria-label={t("Manufacturing journey","निर्माण प्रक्रिया")}><span>{t("01 Discover partners","01 साझेदार खोजें")}</span><span>{t("02 Share requirements","02 आवश्यकताएँ दें")}</span><span>{t("03 Review quotations","03 कोटेशन देखें")}</span><span>{t("04 Manage project","04 परियोजना प्रबंधन")}</span></nav><div className="directory-toolbar"><h2>{locale==="hi"?"निर्माता खोजें":"Discover manufacturers"}</h2><span>{result&&!result.error?rows.length+(locale==="hi"?" निर्माता":" manufacturers"):""}</span></div>
 {!result||result.error?<section className="empty-panel" role="alert"><h2>{c.load}</h2><Link className="language-link" href={"/"+locale+"/manufacturers"}>{locale==="hi"?"फिर देखें":"Reload directory"}</Link></section>:rows.length?<ul className="maker-grid">{rows.map(row=><li key={row.id} className="maker-card"><span className="maker-monogram" aria-hidden="true">{Array.from(row.name.trim())[0]?.toUpperCase()??"M"}</span><div><p className="journey-kicker">{t("Eligible directory listing","योग्य निर्देशिका रिकॉर्ड")}</p><h3>{row.name}</h3><p className="text-sm text-[var(--muted)]">{[row.city,row.region].filter(Boolean).join(", ")}</p></div><p className="maker-note">{t("Confirm product fit, capacity and certifications before committing.","प्रतिबद्धता से पहले क्षमता, उत्पाद और प्रमाणपत्र जाँचें।")}</p><div className="flex flex-wrap gap-2"><Link className="language-link" href={`/${locale}/manufacturers/${row.id}?kind=${requestKind}`}>{t("View profile","प्रोफ़ाइल देखें")}</Link><Link className="language-link home-primary" href={`/${locale}/account/manufacturing?maker=${row.id}&kind=${requestKind}`}>{c.request}</Link></div></li>)}</ul>:<section className="empty-panel"><span className="sector-symbol" aria-hidden="true">04</span><h2>{q?(locale==="hi"?"कोई मिलान नहीं":"No matching manufacturers"):c.empty}</h2>{q&&<Link href={"/"+locale+"/manufacturers"} className="language-link">{locale==="hi"?"सभी निर्माता":"View all manufacturers"}</Link>}<p>{locale==="hi"?"योग्य निर्माताओं के प्रकाशित होने पर वे यहाँ दिखेंगे। अपनी निर्माण परियोजनाएँ कार्यक्षेत्र में प्रबंधित करें।":"Eligible manufacturers will appear here when published. Manage your manufacturing projects in your workspace."}</p><Link className="language-link home-primary" href={"/"+locale+"/account/manufacturing"}>{c.workspace}</Link></section>}
 {mode?.capabilities.includes("private_label")&&<Link className="language-link w-fit" href={`/${locale}/label-studio`}>{labelStudioCopy[locale].title}</Link>}
 {rows.length>0&&<Link className="language-link w-fit" href={`/${locale}/account/manufacturing`}>{c.workspace}</Link>}
 <PublicBusinessDirectory locale={locale} sector={requestKind==="private_label"?"private-label":"manufacturing"} query={q}/>
 <PageEditorial locale={locale} kind="manufacturers"/>
 </main>;
}
