import {IndustryVisual} from "../../../components/industry-visual";
import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@supabase/supabase-js";
import {isLocale} from "../../../locales/messages";
import {masterCopy} from "../../../locales/master-catalog";
import {procurementCopy} from "../../../locales/procurement";
export const dynamic="force-dynamic";
type Product={id:string;name_en:string;name_hi:string;category_en:string;category_hi:string;specification:string;offer_count:number};
type OfferDetails={attributes:{code:string;label_en:string;label_hi:string;value:unknown;unit:string|null}[];packages:{sku:string;material:string;weight_kg:number}[];tiers:{minimum_kg:number;price_inr_per_kg:number}[]};
type Offer={id:string;name:string;description:string;minimum_kg:number;price_inr_per_kg:number;supplier_name:string};
export default async function MasterCatalogue({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{q?:string;product?:string;page?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=masterCopy[locale],root=`/${locale}`;
 const query=await searchParams,q=typeof query.q==="string"?query.q.trim().slice(0,120):"",product=typeof query.product==="string"&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(query.product)?query.product:"";
 const n=Number(query.page),page=Number.isSafeInteger(n)?Math.min(1000,Math.max(1,n)):1;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const client=url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
 const result=client?product?await client.rpc("master_catalog_offers",{target_master:product,page_number:page}):await client.rpc("master_catalog",{term:q,page_number:page}):null;
 const rows=result?.data??[];
 const details=product&&client?new Map(await Promise.all((rows as Offer[]).slice(0,20).map(async item=>{const r=await client.rpc("public_offer_details",{target_listing:item.id});return [item.id,r.error?null:r.data as OfferDetails|null] as const;}))):new Map<string,OfferDetails|null>();
 const link=(p:number)=>"?"+new URLSearchParams({q,product,page:String(p)}),money=new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{style:"currency",currency:"INR"});
 return <main className="site-shell public-page"><h1 className="text-3xl font-semibold">{product?c.offers:c.title}</h1><IndustryVisual name="sourcing" locale={locale}/><p>{c.note}</p>
 {product?<div className="flex flex-wrap gap-3"><Link href={root+"/catalog?q="+encodeURIComponent(q)} className="underline">{c.title}</Link><Link href={root+"/ingredients?master="+product} className="language-link">{locale==="hi"?"ऑफर फ़िल्टर करें":"Filter these offers"}</Link></div>:<form method="get" className="flex flex-wrap gap-3 items-end"><label className="grid flex-1 gap-2">{c.search}<input className="account-input" name="q" type="search" maxLength={120} defaultValue={q}/></label><button type="submit" className="language-link">{c.find}</button><Link className="language-link" href={root+"/ingredients?q="+encodeURIComponent(q)}>{locale==="hi"?"उन्नत खोज":"Advanced search"}</Link></form>}
 {!result||result.error?<p role="alert">{c.error}</p>:rows.length===0?<section className="empty-panel"><h2>{c.empty}</h2><Link className="language-link" href={root+"/catalog"}>{locale==="hi"?"कैटलॉग देखें":"Browse catalogue"}</Link></section>:<ul className="grid gap-4 sm:grid-cols-2">{product?(rows as Offer[]).slice(0,20).map(item=><li key={item.id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4"><h2 className="font-semibold">{item.name} · {item.supplier_name}</h2><p className="break-words">{item.description}</p><p>{c.price}: {money.format(item.price_inr_per_kg)} · {c.min}: {item.minimum_kg}</p>{(()=>{const d=details.get(item.id);return d?<div className="grid gap-2 text-sm"><p className="text-[var(--muted)]">{locale==="hi"?"आपूर्तिकर्ता घोषित विवरण; मूल्य सांकेतिक हैं।":"Supplier-declared details; prices indicative."}</p>{d.attributes.map(a=><p key={a.code}>{locale==="hi"?a.label_hi:a.label_en}: {String(a.value)} {a.unit??""}</p>)}{d.packages.map(p=><p key={p.sku}>{p.sku} · {p.material} · {p.weight_kg} kg</p>)}{d.tiers.map(t=><p key={t.minimum_kg}>{t.minimum_kg} kg+ · {money.format(t.price_inr_per_kg)}/kg</p>)}</div>:null;})()}<Link className="underline" href={root+"/account/rfqs?listing="+item.id}>{procurementCopy[locale].request}</Link></li>):(rows as Product[]).slice(0,20).map(item=><li key={item.id} className="grid gap-2 rounded-lg border border-[var(--border)] p-4"><h2 className="font-semibold">{locale==="hi"?item.name_hi:item.name_en}</h2><p>{locale==="hi"?item.category_hi:item.category_en}</p><p className="break-words">{item.specification}</p><p>{c.offers}: {item.offer_count}</p><Link className="underline" href={"?"+new URLSearchParams({q,product:item.id})}>{c.compare}</Link></li>)}</ul>}
 <nav className="flex gap-3">{page>1&&<Link className="language-link" href={link(page-1)}>{c.previous}</Link>}{rows.length>20&&page<1000&&<Link className="language-link" href={link(page+1)}>{c.next}</Link>}</nav></main>;
}
