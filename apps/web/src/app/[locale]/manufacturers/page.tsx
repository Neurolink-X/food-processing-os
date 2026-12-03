import Link from "next/link";
import {labelStudioCopy} from "../../../locales/label-studio";
import {publicBusinessMode} from "../../../server/modules/platform/mode-read";
import {notFound} from "next/navigation";
import {createClient} from "@supabase/supabase-js";
import {isLocale} from "../../../locales/messages";
import {manufacturingCopy} from "../../../locales/manufacturing";
export const dynamic="force-dynamic";
export default async function Manufacturers({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=manufacturingCopy[locale];
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const result=url&&key?await createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).rpc("manufacturer_directory"):null;
 const mode=await publicBusinessMode();
 const rows:{id:string;name:string;city:string;region:string}[]=result?.data??[];
 return <main className="mx-auto grid max-w-5xl gap-4 px-6 py-12"><h1 className="text-3xl font-semibold">{c.directory}</h1><p>{c.eligibility}</p><p>{c.limit}</p>
 {!result||result.error?<p role="alert">{c.load}</p>:rows.length?<ul className="grid gap-3 sm:grid-cols-2">{rows.map(row=><li key={row.id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4"><h2 className="font-semibold">{row.name}</h2><p>{row.city}, {row.region}</p><Link className="underline" href={`/${locale}/account/manufacturing?maker=${row.id}`}>{c.request}</Link></li>)}</ul>:<p>{c.empty}</p>}
 {mode?.capabilities.includes("private_label")&&<Link className="language-link w-fit" href={`/${locale}/label-studio`}>{labelStudioCopy[locale].title}</Link>}
 <Link className="language-link w-fit" href={`/${locale}/account/manufacturing`}>{c.workspace}</Link></main>;
}
