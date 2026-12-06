import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../../../locales/messages";
import {identityClient,verifiedSession} from "../../../../../../server/modules/identity/client";
import {saveDirect} from "../../../../../../server/modules/procurement/direct-actions";
import {SubmitButton} from "../../../../../../components/submit-button";
export const dynamic="force-dynamic";
export default async function DirectOffers({params,searchParams}:{params:Promise<{locale:string;organisationId:string}>;searchParams:Promise<{status?:string}>}){
 const {locale,organisationId:org}=await params;if(!isLocale(locale)||!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(org))notFound();
 const root="/"+locale+"/account/supplier/"+org,t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;if(!client||!session?.data.user?.email_confirmed_at)redirect("/"+locale+"/auth/login");
 const [member,profile,listings]=await Promise.all([client.from("organisation_memberships").select("role").eq("organisation_id",org).eq("user_id",session.data.user.id).maybeSingle(),client.from("organisation_business_profiles").select("business_type").eq("organisation_id",org).maybeSingle(),client.from("ingredient_listings").select("id,name,published").eq("organisation_id",org).order("name").limit(100)]);
 if(member.error||member.data?.role!=="owner")notFound();
 const ids=(listings.data??[]).map(l=>l.id),offers=ids.length?await client.from("direct_food_offers").select("id,listing_id,channel,pack_kg,unit_price,tax_per_pack,freight,city,lead_days,terms,active,revision").in("listing_id",ids).limit(100):null;
 const q=await searchParams,failed=Boolean(profile.error||listings.error||offers?.error);
 const label=(name:string,caption:string,type="text",step?:string)=><label>{caption}<input className="account-input" name={name} type={type} step={step} required/></label>;
 return <main className="mx-auto grid max-w-4xl gap-5 px-4 py-8"><Link href={root} className="underline">{t("Supplier workspace","आपूर्तिकर्ता कार्यक्षेत्र")}</Link><h1 className="text-3xl font-semibold">{t("Fixed-price consumer offers","उपभोक्ता निश्चित मूल्य ऑफर")}</h1>
 <p>{t("Only publish genuine consumer-ready food. Enter your actual tax, delivery terms, service city and pack mass. D2C requires a manufacturer profile. Saving the same listing/channel/weight/city updates its revision.","केवल वास्तविक उपभोक्ता योग्य खाद्य उत्पाद प्रकाशित करें। वास्तविक कर, डिलीवरी, शहर और पैक वजन दर्ज करें।")}</p>
 {q.status==="saved"&&<p role="status">{t("Offer saved","ऑफर सहेजा गया")}</p>}{(q.status==="error"||failed)&&<p role="alert">{t("Save or loading failed.","सहेजना या लोड विफल।")}</p>}
 {!failed&&<><form action={saveDirect.bind(null,locale,org)} className="grid gap-3 rounded-xl border border-[var(--border)] p-4 sm:grid-cols-2"><label>{t("Listing","लिस्टिंग")}<select className="account-input" name="listing" required>{(listings.data??[]).map(l=><option key={l.id} value={l.id}>{l.name}{l.published?"":" (draft)"}</option>)}</select></label>
 <label>{t("Channel","चैनल")}<select className="account-input" name="channel"><option value="b2c">B2C</option>{profile.data?.business_type==="manufacturer"&&<option value="d2c">D2C</option>}</select></label>
 {label("weight",t("Pack weight kg","पैक वजन kg"),"number","0.001")}{label("price",t("Goods price INR/kg","मूल्य रु/kg"),"number","0.01")}{label("tax",t("Tax INR/pack","कर रु/पैक"),"number","0.01")}{label("freight",t("Delivery INR/order","डिलीवरी रु/ऑर्डर"),"number","0.01")}{label("city",t("Service city","सेवा शहर"))}{label("days",t("Delivery days (1–30)","डिलीवरी दिन (1–30)"),"number","1")}
 <label>{t("Product and return terms","उत्पाद और वापसी शर्तें")}<textarea className="account-input" name="terms" minLength={5} maxLength={1000} required/></label><label className="flex gap-2"><input type="checkbox" name="active" value="yes" defaultChecked/>{t("Active","सक्रिय")}</label><SubmitButton label={t("Save offer","ऑफर सहेजें")} waiting={t("Saving…","सहेज रहे हैं…")}/></form>
 {(offers?.data??[]).map(o=><article key={o.id} className="grid gap-1 rounded-xl border border-[var(--border)] p-4"><h2 className="font-semibold">{listings.data?.find(l=>l.id===o.listing_id)?.name} · {o.channel} · {o.pack_kg} kg</h2><p>₹{o.unit_price}/kg · {o.city} · {o.active?t("Active","सक्रिय"):t("Inactive","निष्क्रिय")} · v{o.revision}</p><p>{o.terms}</p></article>)}</>}
 </main>;
}
