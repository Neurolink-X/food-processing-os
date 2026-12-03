import {DirectoryMasthead} from "../../../components/directory-masthead";
import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@supabase/supabase-js";
import {isLocale} from "../../../locales/messages";
import {servicesCopy} from "../../../locales/industry-services";
import {publicBusinessMode} from "../../../server/modules/platform/mode-read";
export const dynamic="force-dynamic";
export default async function Directory({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{kind?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=servicesCopy[locale],root=`/${locale}`,query=await searchParams,kind=query.kind==="packaging"?"packaging":"laboratory",mode=await publicBusinessMode();
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const result=mode?.capabilities.includes(kind)&&url&&key?await createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).rpc("industry_service_directory",{service_kind:kind}):null;
 const rows:{id:string;title:string;scope:string;provider_name:string;city:string;valid_until:string}[]=result?.data??[];
 return <main className="site-shell public-page"><DirectoryMasthead locale={locale} title={c.title} description={c.disclaimer} eyebrow={locale==="hi"?"गुणवत्ता और पैकेजिंग":"Quality & packaging"} visual={kind==="laboratory"?"laboratory":undefined}/><nav className="flex gap-2">{mode?.capabilities.includes("laboratory")&&<Link className="language-link" href="?kind=laboratory">{c.lab}</Link>}{mode?.capabilities.includes("packaging")&&<Link className="language-link" href="?kind=packaging">{c.packaging}</Link>}</nav><h2 className="text-xl font-semibold">{kind==="laboratory"?c.lab:c.packaging}</h2>{!mode?.capabilities.includes(kind)?<section className="empty-panel"><h2>{c.empty}</h2><Link className="language-link" href={root+"/account/services"}>{c.requests}</Link></section>:!result||result.error?<p role="alert">{c.error}</p>:rows.length?rows.map(o=><article key={o.id} className="grid gap-2 rounded border border-[var(--border)] p-4"><h3 className="font-semibold">{o.title} · {o.provider_name}</h3><p>{o.scope} · {o.city} · {c.expiry}: {o.valid_until}</p><Link className="underline" href={root+"/account/services?offer="+o.id}>{c.request}</Link></article>):<section className="empty-panel"><h2>{c.empty}</h2><Link className="language-link" href={root+"/account/services"}>{c.requests}</Link></section>}<Link className="language-link w-fit" href={root+"/account/services"}>{c.requests}</Link></main>;
}
