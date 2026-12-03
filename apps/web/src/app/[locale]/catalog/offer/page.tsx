import Link from "next/link";
import {DirectoryMasthead} from "../../../../components/directory-masthead";
import {notFound} from "next/navigation";
import {createClient} from "@supabase/supabase-js";
import {isLocale} from "../../../../locales/messages";
export const dynamic="force-dynamic";
type Offer={id:string;name:string;description:string;minimum_kg:number;price_inr_per_kg:number;supplier_name:string};
type Detail={attributes:{code:string;label_en:string;label_hi:string;value:unknown;unit:string|null}[];packages:{sku:string;material:string;weight_kg:number}[];tiers:{minimum_kg:number;price_inr_per_kg:number}[]};
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export default async function TechnicalOffer({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{product?:string;listing?:string;page?:string;q?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();
 const q=await searchParams,root="/"+locale,t=(en:string,hi:string)=>locale==="hi"?hi:en;
 if(typeof q.product!=="string"||typeof q.listing!=="string"||!uuid.test(q.product)||!uuid.test(q.listing))notFound();
 const n=Number(q.page??1),page=Number.isInteger(n)&&n>=1&&n<=1000?n:1;
 const back=root+"/catalog?"+new URLSearchParams({product:q.product,page:String(page),q:typeof q.q==="string"?q.q.slice(0,120):""});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const client=url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
 const result=client?await client.rpc("master_catalog_offers",{target_master:q.product,page_number:page}):null;
 const offer=(result?.data as Offer[]|null)?.slice(0,20).find(o=>o.id===q.listing);
 if(result&&!result.error&&!offer)notFound();
 const detail=offer&&client?await client.rpc("public_offer_details",{target_listing:offer.id}):null;
 const data=detail&&!detail.error?detail.data as Detail|null:null;
 const money=new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{style:"currency",currency:"INR"});
 return <main className="site-shell public-page"><Link href={back} className="w-fit underline">{t("Back to eligible offers","योग्य ऑफर पर वापस")}</Link>
 {!result||result.error||!offer?<section className="empty-panel" role="alert"><h1>{t("Offer unavailable","ऑफर उपलब्ध नहीं")}</h1><p>{t("The catalogue could not be loaded. Return to the supplier offers and try again.","कैटलॉग लोड नहीं हुआ। ऑफर पर वापस जाएँ।")}</p></section>:<>
 <DirectoryMasthead locale={locale} title={offer.name} description={offer.supplier_name} eyebrow={t("Industrial ingredient • supplier offer","औद्योगिक सामग्री • आपूर्तिकर्ता ऑफर")}/>
 <nav className="detail-nav" aria-label={t("Product information","उत्पाद जानकारी")}>{[["description",t("Overview","अवलोकन")],["specifications",t("Specifications","विनिर्देश")],["packaging",t("Packaging","पैकेजिंग")],["documents",t("Quality documents","गुणवत्ता दस्तावेज़")],["commercial",t("Pricing & RFQ","मूल्य और RFQ")]].map(([id,label])=><a key={id} href={"#"+id}>{label}</a>)}</nav><div className="technical-layout"><div className="grid gap-4"><section id="description" className="technical-panel"><h2>{t("Product description","उत्पाद विवरण")}</h2><p className="whitespace-pre-wrap break-words">{offer.description}</p></section>
 <section id="specifications" className="technical-panel"><h2>{t("Technical specifications","तकनीकी विनिर्देश")}</h2>{detail?.error?<p role="alert">{t("Specifications could not be loaded.","विनिर्देश लोड नहीं हुए।")}</p>:data?.attributes.length?<dl>{data.attributes.map(a=><div key={a.code}><dt>{locale==="hi"?a.label_hi:a.label_en}</dt><dd>{String(a.value)} {a.unit??""}</dd></div>)}</dl>:<p>{t("No published specifications for this offer.","इस ऑफर के प्रकाशित विनिर्देश नहीं हैं।")}</p>}<p className="text-sm text-[var(--muted)]">{t("Supplier declarations are not batch-specific quality verification.","आपूर्तिकर्ता का विवरण बैच गुणवत्ता सत्यापन नहीं है।")}</p></section>
 <section id="packaging" className="technical-panel"><h2>{t("Packaging options","पैकेजिंग विकल्प")}</h2>{data?.packages.length?<div className="table-scroll"><table><thead><tr><th>{t("SKU","SKU")}</th><th>{t("Material","सामग्री")}</th><th>{t("Weight","वजन")}</th></tr></thead><tbody>{data.packages.map(p=><tr key={p.sku}><td>{p.sku}</td><td>{p.material}</td><td>{p.weight_kg} kg</td></tr>)}</tbody></table></div>:<p>{t("No published packaging variants.","प्रकाशित पैकेजिंग विकल्प नहीं हैं।")}</p>}</section>
 <section id="documents" className="technical-panel"><h2>{t("Documents and quality evidence","दस्तावेज़ और गुणवत्ता प्रमाण")}</h2><p>{t("Request the applicable batch COA, technical data sheet, allergen and storage information from the supplier. No public document or certification is asserted here.","आपूर्तिकर्ता से लागू बैच COA, तकनीकी दस्तावेज़, एलर्जेन और भंडारण जानकारी माँगें। यहाँ कोई सार्वजनिक प्रमाणपत्र घोषित नहीं है।")}</p></section></div>
 <aside id="commercial" className="technical-panel commercial-panel"><h2>{t("Commercial terms","व्यावसायिक शर्तें")}</h2><p className="text-3xl font-bold">{money.format(offer.price_inr_per_kg)} <span className="text-sm font-medium">/ kg</span></p><dl><div><dt>{t("Minimum order","न्यूनतम ऑर्डर")}</dt><dd>{offer.minimum_kg} kg</dd></div></dl>
 <h3 className="font-semibold">{t("Indicative volume pricing","सांकेतिक मात्रा मूल्य")}</h3>{data?.tiers.length?<dl>{data.tiers.map(tier=><div key={tier.minimum_kg}><dt>{tier.minimum_kg} kg+</dt><dd>{money.format(tier.price_inr_per_kg)}/kg</dd></div>)}</dl>:<p className="text-sm">{t("Request volume pricing from the supplier.","आपूर्तिकर्ता से मात्रा मूल्य माँगें।")}</p>}
 <Link href={root+"/account/rfqs?listing="+offer.id} className="fz-lime-button">{t("Request quotation","कोटेशन अनुरोध")}</Link><p className="text-sm text-[var(--muted)]">{t("Prices are indicative. Confirm availability, sample terms, delivery and final commercial terms through an RFQ.","मूल्य सांकेतिक हैं। उपलब्धता, नमूना, डिलीवरी और अंतिम शर्तें RFQ से तय करें।")}</p></aside></div></>}</main>;
}
