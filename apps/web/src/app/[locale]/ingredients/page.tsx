import {PublicBusinessDirectory} from "../../../components/public-business-directory";
import {PageEditorial} from "../../../components/page-editorial";
import {DirectoryMasthead} from "../../../components/directory-masthead";
import Link from "next/link";
import {procurementCopy} from "../../../locales/procurement";
import {createClient} from "@supabase/supabase-js";
import {notFound} from "next/navigation";
import {catalogCopy} from "../../../locales/catalog";
import {isLocale} from "../../../locales/messages";
export const dynamic="force-dynamic";
type Listing={id:string;name:string;description:string;supplier_name:string;minimum_kg:number;price_inr_per_kg:number};
type Facets={categories:{id:string;name_en:string;name_hi:string}[];attributes:{category_id:string;code:string;label_en:string;label_hi:string;unit:string|null}[]};
type Query={q?:string;page?:string;category?:string;low?:string;price?:string;moq?:string;pack?:string;attribute?:string;min?:string;max?:string;sort?:string;master?:string};
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export default async function Ingredients({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<Query>}){
 const {locale}=await params;if(!isLocale(locale))notFound();
 const search=await searchParams,copy=catalogCopy[locale],procurement=procurementCopy[locale],t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const field=(key:keyof Query)=>typeof search[key]==="string"?String(search[key]).trim():"";
 const q=field("q").slice(0,120),category=uuid.test(field("category"))?field("category"):"",master=uuid.test(field("master"))?field("master"):"";
 const sort=["relevance","price_asc","price_desc","moq_asc"].includes(field("sort"))?field("sort"):"relevance";
 const numeric=(key:keyof Query,positive=false)=>{const v=field(key);return /^-?\d{1,12}(?:\.\d{1,8})?$/.test(v)&&(!positive||Number(v)>0)?v:""};
 const low=numeric("low"),price=numeric("price",true),moq=numeric("moq",true),pack=numeric("pack",true);
 const attribute=category&&/^[a-z][a-z0-9_]{1,39}$/.test(field("attribute"))?field("attribute"):"",min=attribute?numeric("min"):"",max=attribute?numeric("max"):"";
 const n=Number(field("page")),page=Number.isSafeInteger(n)?Math.min(1000,Math.max(1,n)):1;
 const fields={q,category,master,sort,low,price,moq,pack,attribute,min,max};
 const pageLink=(p:number)=>"?"+new URLSearchParams({...fields,page:String(p)}).toString();
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const client=url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
 const invalid=Boolean((field("low")&&!low)||(field("price")&&!price)||(field("moq")&&!moq)||(field("pack")&&!pack)||(attribute&&field("min")&&!min)||(attribute&&field("max")&&!max)||(min&&max&&Number(min)>Number(max))||(low&&price&&Number(low)>Number(price)));
 const [result,facetResult]=client?await Promise.all([invalid?null:client.rpc("filter_ingredient_offers",{term:q,page_number:page,category:category||null,min_price:low||null,max_price:price||null,max_moq:moq||null,package_kg:pack||null,attribute_code:attribute||null,min_attribute:min||null,max_attribute:max||null,sort_order:sort,target_master:master||null}),client.rpc("public_catalog_facets")]):[null,null];
 const facets=facetResult?.data as Facets|null,attributes=(facets?.attributes??[]).filter(a=>a.category_id===category);
 const listings:Listing[]=result?.data??[],hasNext=listings.length>20&&page<1000;
 const number=new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN"),currency=new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{style:"currency",currency:"INR"});
 return <main className="site-shell public-page"><DirectoryMasthead locale={locale} title={copy.ingredients} description={copy.intro} eyebrow={locale==="hi"?"सामग्री सोर्सिंग":"Ingredient sourcing"} visual="sourcing" quoteKind="ingredients"/>
 <div className="ingredient-layout"><form method="get" className="ingredient-filters"><h2>{t("Refine your search","खोज को बेहतर बनाएँ")}</h2><div className="ingredient-filter-fields">
 {master&&<input type="hidden" name="master" value={master}/>}
 <label className="grid gap-1">{procurement.search}<input className="account-input" type="search" name="q" maxLength={120} defaultValue={q} placeholder={t("Ingredient, synonym or Hindi name","सामग्री, वैकल्पिक या हिंदी नाम")}/></label>
 <label>{t("Category","श्रेणी")}<select className="account-input" name="category" defaultValue={category}><option value="">{t("All categories","सभी श्रेणियाँ")}</option>{(facets?.categories??[]).map(c=><option key={c.id} value={c.id}>{locale==="hi"?c.name_hi:c.name_en}</option>)}</select></label>
 <label>{t("Minimum price (INR/kg)","न्यूनतम मूल्य (रु/kg)")}<input type="number" name="low" min="0" step="0.01" className="account-input" defaultValue={low}/></label>
 <label>{t("Maximum price (INR/kg)","अधिकतम मूल्य (रु/kg)")}<input type="number" name="price" min="0.01" step="0.01" className="account-input" defaultValue={price}/></label>
 <label>{t("Maximum minimum order (kg)","अधिकतम न्यूनतम ऑर्डर (kg)")}<input type="number" name="moq" min="0.001" step="0.001" className="account-input" defaultValue={moq}/></label>
 <label>{t("Exact packaging weight (kg)","सटीक पैक वजन (kg)")}<input type="number" name="pack" min="0.001" step="0.001" className="account-input" defaultValue={pack}/></label>
 {attributes.length>0&&<><label>{t("Numeric specification","संख्यात्मक विनिर्देश")}<select name="attribute" className="account-input" defaultValue={attribute}><option value="">{t("Any specification","कोई भी विनिर्देश")}</option>{attributes.map(a=><option key={a.code} value={a.code}>{locale==="hi"?a.label_hi:a.label_en}{a.unit?" ("+a.unit+")":""}</option>)}</select></label><label>{t("Minimum specification value","न्यूनतम विनिर्देश मान")}<input name="min" className="account-input" type="number" step="any" defaultValue={min}/></label><label>{t("Maximum specification value","अधिकतम विनिर्देश मान")}<input name="max" className="account-input" type="number" step="any" defaultValue={max}/></label></>}
 <label>{t("Sort by","क्रम")}<select name="sort" className="account-input" defaultValue={sort}><option value="relevance">{t("Relevance","प्रासंगिकता")}</option><option value="price_asc">{t("Price: low to high","मूल्य: कम से अधिक")}</option><option value="price_desc">{t("Price: high to low","मूल्य: अधिक से कम")}</option><option value="moq_asc">{t("Minimum order: low to high","न्यूनतम ऑर्डर: कम से अधिक")}</option></select></label>
 </div><div className="flex flex-wrap items-end gap-2"><button type="submit" className="language-link home-primary">{procurement.find}</button><Link href={"/"+locale+"/ingredients"} className="language-link">{t("Clear filters","फ़िल्टर हटाएँ")}</Link></div>
 <p className="text-xs text-[var(--muted)]">{t("Apply a category first to select its technical specifications. Prices and limits are supplier-declared, not final quotations or laboratory approval.","तकनीकी विनिर्देश चुनने के लिए पहले श्रेणी लागू करें। मूल्य और सीमाएँ आपूर्तिकर्ता द्वारा घोषित हैं, अंतिम कोटेशन या प्रयोगशाला स्वीकृति नहीं।")}</p>
 </form><section className="ingredient-results" aria-label={t("Ingredient search results","सामग्री खोज परिणाम")}><div className="directory-toolbar"><h2>{t("Supplier offers","आपूर्तिकर्ता ऑफर")}</h2>{result&&!result.error&&!invalid&&<span>{t("Page","पृष्ठ")} {page} · {Math.min(listings.length,20)} {t("offers","ऑफर")}</span>}</div>
 {invalid?<p className="mt-6" role="alert">{t("Check numeric filters and specification range.","संख्यात्मक फ़िल्टर और सीमा जाँचें।")}</p>:!result||result.error||facetResult?.error?<p className="mt-6" role="alert">{copy.unavailable}</p>:listings.length===0?<section className="empty-panel"><h2>{copy.empty}</h2><p>{t("Try broader search terms or clear the filters.","व्यापक खोज शब्द आज़माएँ या फ़िल्टर हटाएँ।")}</p><Link className="language-link" href={"/"+locale+"/ingredients"}>{t("Clear filters","फ़िल्टर हटाएँ")}</Link></section>:<ul className="catalog-grid">{listings.slice(0,20).map(l=><li key={l.id} className="catalog-card"><h2 className="text-xl font-semibold">{l.name}</h2><p className="break-words">{l.description}</p><p className="text-sm text-[var(--muted)]">{l.supplier_name}</p><p className="ingredient-price">{currency.format(l.price_inr_per_kg)} <span>/ kg</span></p><p className="text-sm">{copy.min} · {number.format(l.minimum_kg)}</p><Link className="language-link home-primary" href={"/"+locale+"/account/rfqs?listing="+l.id}>{procurement.request}</Link></li>)}</ul>}
 {(page>1||hasNext)&&<nav className="mt-6 flex gap-3">{page>1&&<Link className="language-link" href={pageLink(page-1)}>{procurement.previous}</Link>}{hasNext&&<Link className="language-link" href={pageLink(page+1)}>{procurement.next}</Link>}</nav>}
 </section></div>
 <PublicBusinessDirectory locale={locale} sector="ingredients" query={q}/>
 <PageEditorial locale={locale} kind="ingredients"/>
 </main>;
}
