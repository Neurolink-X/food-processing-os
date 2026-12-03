import Link from "next/link";
import {createClient} from "@supabase/supabase-js";
import {notFound} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import type {DirectOffer} from "../../../components/direct-checkout";
export const dynamic="force-dynamic";
export default async function Shop({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{page?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const root="/"+locale,t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const q=await searchParams,n=Number(q.page??1),page=Number.isInteger(n)&&n>=1&&n<=1000?n:1;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const client=url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
 const result=await client?.rpc("direct_offer_directory",{page_number:page}),rows=(result?.data??[]) as DirectOffer[];
 return <main className="site-shell grid gap-5 py-8"><h1 className="text-3xl font-semibold">{t("Food shop","खाद्य दुकान")}</h1><p>{t("Fixed-price packs from eligible suppliers and manufacturers. Stock is checked and reserved at checkout; pay only after verifying the approved destination.","योग्य आपूर्तिकर्ताओं और निर्माताओं से निश्चित मूल्य पैक। चेकआउट पर स्टॉक जाँचा और आरक्षित किया जाता है।")}</p>
 {!result||result.error?<p role="alert">{t("Offers unavailable.","ऑफर उपलब्ध नहीं।")}</p>:rows.length===0?<p>{t("No active offers.","कोई सक्रिय ऑफर नहीं।")}</p>:<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.slice(0,20).map(o=><article key={o.id} className="grid gap-2 rounded-xl border border-[var(--border)] p-4"><p className="text-xs uppercase">{o.channel}</p><h2 className="font-semibold text-lg">{o.name}</h2><p>{o.supplier_name} · {o.pack_kg} kg</p><p className="font-semibold">₹{o.pack_price} / {t("pack","पैक")}</p><p>{t("Tax per pack","प्रति पैक कर")}: ₹{o.tax_per_pack} · {t("Delivery","डिलीवरी")}: ₹{o.freight}</p><p>{o.city} · {o.lead_days} {t("days","दिन")}</p><p className="break-words text-sm">{o.terms}</p><Link className="language-link w-fit" href={root+"/account/direct?offer="+o.id}>{t("Buy now","अभी खरीदें")}</Link></article>)}</div>}
 <nav className="flex gap-2">{page>1&&<Link href={"?page="+(page-1)} className="language-link">{t("Previous","पिछला")}</Link>}{page<1000&&rows.length>20&&<Link href={"?page="+(page+1)} className="language-link">{t("Next","अगला")}</Link>}</nav></main>;
}
