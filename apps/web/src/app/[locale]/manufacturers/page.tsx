import {DirectoryMasthead} from "../../../components/directory-masthead";
import Link from "next/link";
import {labelStudioCopy} from "../../../locales/label-studio";
import {publicBusinessMode} from "../../../server/modules/platform/mode-read";
import {notFound} from "next/navigation";
import {createClient} from "@supabase/supabase-js";
import {isLocale} from "../../../locales/messages";
import {manufacturingCopy} from "../../../locales/manufacturing";
export const dynamic="force-dynamic";
export default async function Manufacturers({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{q?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=manufacturingCopy[locale];
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const result=url&&key?await createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).rpc("manufacturer_directory"):null;
 const mode=await publicBusinessMode();
 const query=(await searchParams).q,q=typeof query==="string"?query.trim().slice(0,120):"";
 const all:{id:string;name:string;city:string;region:string}[]=result?.data??[];
 const rows=all.filter(row=>[row.name,row.city,row.region].some(v=>String(v??"").toLocaleLowerCase().includes(q.toLocaleLowerCase())));
 return <main className="site-shell public-page"><DirectoryMasthead locale={locale} title={c.directory} description={c.eligibility} eyebrow={locale==="hi"?"निर्माण नेटवर्क":"Manufacturing network"} visual="manufacturing"/><details className="text-sm text-[var(--muted)]"><summary>{locale==="hi"?"डायरेक्टरी के बारे में":"About this directory"}</summary><p className="mt-2">{c.limit}</p></details>
 <form method="get" className="directory-search"><label className="grid gap-1"><span>{locale==="hi"?"निर्माता या स्थान":"Manufacturer name or location"}</span><input className="account-input" type="search" name="q" maxLength={120} defaultValue={q}/></label><button className="language-link home-primary" type="submit">{locale==="hi"?"खोजें":"Search"}</button>{q&&<Link className="language-link" href={"/"+locale+"/manufacturers"}>{locale==="hi"?"साफ़ करें":"Clear"}</Link>}</form><p className="text-sm text-[var(--muted)]">{locale==="hi"?"खोज अधिकतम 100 प्रकाशित निर्माताओं पर लागू है।":"Search applies to the current directory of up to 100 eligible manufacturers."}</p>
 <div className="directory-toolbar"><h2>{locale==="hi"?"निर्माता खोजें":"Discover manufacturers"}</h2><span>{result&&!result.error?rows.length+(locale==="hi"?" निर्माता":" manufacturers"):""}</span></div>
 {!result||result.error?<section className="empty-panel" role="alert"><h2>{c.load}</h2><Link className="language-link" href={"/"+locale+"/manufacturers"}>{locale==="hi"?"फिर देखें":"Reload directory"}</Link></section>:rows.length?<ul className="grid gap-3 sm:grid-cols-2">{rows.map(row=><li key={row.id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4"><h2 className="font-semibold">{row.name}</h2><p>{row.city}, {row.region}</p><Link className="underline" href={`/${locale}/account/manufacturing?maker=${row.id}`}>{c.request}</Link></li>)}</ul>:<section className="empty-panel"><span className="sector-symbol" aria-hidden="true">04</span><h2>{q?(locale==="hi"?"कोई मिलान नहीं":"No matching manufacturers"):c.empty}</h2>{q&&<Link href={"/"+locale+"/manufacturers"} className="language-link">{locale==="hi"?"सभी निर्माता":"View all manufacturers"}</Link>}<p>{locale==="hi"?"योग्य निर्माताओं के प्रकाशित होने पर वे यहाँ दिखेंगे। अपनी निर्माण परियोजनाएँ कार्यक्षेत्र में प्रबंधित करें।":"Eligible manufacturers will appear here when published. Manage your manufacturing projects in your workspace."}</p><Link className="language-link home-primary" href={"/"+locale+"/account/manufacturing"}>{c.workspace}</Link></section>}
 {mode?.capabilities.includes("private_label")&&<Link className="language-link w-fit" href={`/${locale}/label-studio`}>{labelStudioCopy[locale].title}</Link>}
 {rows.length>0&&<Link className="language-link w-fit" href={`/${locale}/account/manufacturing`}>{c.workspace}</Link>}</main>;
}
