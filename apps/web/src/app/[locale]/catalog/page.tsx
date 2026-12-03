import {PublicBusinessDirectory} from "../../../components/public-business-directory";
import {PageEditorial} from "../../../components/page-editorial";
import {DirectoryMasthead} from "../../../components/directory-masthead";
import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@supabase/supabase-js";
import {isLocale} from "../../../locales/messages";
import {masterCopy} from "../../../locales/master-catalog";
import {procurementCopy} from "../../../locales/procurement";
export const dynamic="force-dynamic";
type Product={id:string;name_en:string;name_hi:string;category_en:string;category_hi:string;specification:string;offer_count:number};
type Offer={id:string;name:string;description:string;minimum_kg:number;price_inr_per_kg:number;supplier_name:string};
export default async function MasterCatalogue({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{q?:string;product?:string;page?:string;view?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=masterCopy[locale],root=`/${locale}`;
 const query=await searchParams,q=typeof query.q==="string"?query.q.trim().slice(0,120):"",product=typeof query.product==="string"&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(query.product)?query.product:"";
 const view=query.view==="list"?"list":"grid";
 const n=Number(query.page),page=Number.isSafeInteger(n)?Math.min(1000,Math.max(1,n)):1;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const client=url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
 const result=client?product?await client.rpc("master_catalog_offers",{target_master:product,page_number:page}):await client.rpc("master_catalog",{term:q,page_number:page}):null;
 const rows=result?.data??[];
 const link=(p:number)=>"?"+new URLSearchParams({q,product,page:String(p),view}),money=new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{style:"currency",currency:"INR"});
 return <main className="site-shell public-page"><DirectoryMasthead locale={locale} title={product?c.offers:c.title} description={c.note} eyebrow={locale==="hi"?"थोक खरीद":"Wholesale procurement"} visual="sourcing" quoteKind="ingredients"/>
 {product?<div className="flex flex-wrap gap-3"><Link href={root+"/catalog?q="+encodeURIComponent(q)} className="underline">{c.title}</Link><Link href={root+"/ingredients?master="+product} className="language-link">{locale==="hi"?"ऑफर फ़िल्टर करें":"Filter these offers"}</Link></div>:<form method="get" className="flex flex-wrap gap-3 items-end"><label className="grid flex-1 gap-2">{c.search}<input className="account-input" name="q" type="search" maxLength={120} defaultValue={q}/></label><button type="submit" className="language-link">{c.find}</button><Link className="language-link" href={root+"/ingredients?q="+encodeURIComponent(q)}>{locale==="hi"?"उन्नत खोज":"Advanced search"}</Link></form>}
 <div className="directory-toolbar"><h2>{locale==="hi"?"खोज परिणाम":"Browse results"}</h2><div className="flex gap-2">{(["grid","list"] as const).map(v=><Link key={v} href={"?"+new URLSearchParams({q,product,page:String(page),view:v})} aria-current={v===view?"page":undefined} className={"language-link"+(v===view?" home-primary":"")}>{v==="grid"?(locale==="hi"?"ग्रिड":"Grid"):(locale==="hi"?"सूची":"List")}</Link>)}</div></div>
 {product&&result&&!result.error&&rows.length>0&&<section className="technical-panel"><h2>{locale==="hi"?"आपूर्तिकर्ता तुलना":"Compare supplier offers"}</h2><p className="text-sm text-[var(--muted)]">{locale==="hi"?"वर्तमान पृष्ठ के सांकेतिक मूल्य और न्यूनतम मात्रा। RFQ से अंतिम शर्तें तय करें।":"Compare indicative prices and minimum quantities on this page. Confirm final terms through an RFQ."}</p><div className="table-scroll" tabIndex={0} role="region" aria-label={locale==="hi"?"आपूर्तिकर्ता तुलना":"Supplier comparison table"}><table><thead><tr><th scope="col">{locale==="hi"?"आपूर्तिकर्ता":"Supplier"}</th><th scope="col">{c.price}</th><th scope="col">{c.min}</th><th scope="col">{locale==="hi"?"विवरण":"Details"}</th></tr></thead><tbody>{(rows as Offer[]).slice(0,20).map(item=><tr key={item.id}><th scope="row">{item.supplier_name}</th><td>{money.format(item.price_inr_per_kg)}</td><td>{item.minimum_kg}</td><td><Link className="underline" href={root+"/catalog/offer?"+new URLSearchParams({product,listing:item.id,page:String(page),q})}>{locale==="hi"?"विनिर्देश":"Specifications"}</Link></td></tr>)}</tbody></table></div></section>}
 {!result||result.error?<p role="alert">{c.error}</p>:rows.length===0?<section className="empty-panel"><h2>{c.empty}</h2><Link className="language-link" href={root+"/catalog"}>{locale==="hi"?"कैटलॉग देखें":"Browse catalogue"}</Link></section>:<ul className={view==="list"?"catalog-list":"catalog-grid"}>{product?(rows as Offer[]).slice(0,20).map(item=><li key={item.id} className="catalog-card"><h2 className="font-semibold">{item.name} · {item.supplier_name}</h2><p className="break-words">{item.description}</p><p>{c.price}: {money.format(item.price_inr_per_kg)} · {c.min}: {item.minimum_kg}</p><div className="flex flex-wrap gap-2"><Link className="language-link home-primary" href={root+"/catalog/offer?"+new URLSearchParams({product,listing:item.id,page:String(page),q})}>{locale==="hi"?"तकनीकी विवरण":"Technical details"}</Link><Link className="language-link" href={root+"/account/rfqs?listing="+item.id}>{procurementCopy[locale].request}</Link></div></li>):(rows as Product[]).slice(0,20).map(item=><li key={item.id} className="catalog-card"><h2 className="font-semibold">{locale==="hi"?item.name_hi:item.name_en}</h2><p>{locale==="hi"?item.category_hi:item.category_en}</p><p className="break-words">{item.specification}</p><p>{c.offers}: {item.offer_count}</p><Link className="underline" href={"?"+new URLSearchParams({q,product:item.id})}>{c.compare}</Link></li>)}</ul>}
 <nav className="flex gap-3">{page>1&&<Link className="language-link" href={link(page-1)}>{c.previous}</Link>}{rows.length>20&&page<1000&&<Link className="language-link" href={link(page+1)}>{c.next}</Link>}</nav>
 <PublicBusinessDirectory locale={locale} sector="ingredients" query={q}/>
 <PageEditorial locale={locale} kind="catalog"/>
 </main>;
}
