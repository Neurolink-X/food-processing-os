import Link from "next/link";
import {randomUUID} from "node:crypto";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";
import {DirectCheckout,type DirectOffer} from "../../../../components/direct-checkout";
export const dynamic="force-dynamic";
export default async function Direct({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{offer?:string;status?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const root="/"+locale,t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const q=await searchParams,id=typeof q.offer==="string"&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(q.offer)?q.offer:null;
 const next=id?root+"/account/direct?offer="+id:"";
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login"+(next?"?"+new URLSearchParams({next}):""));
 const [offer,members]=await Promise.all([id?client.rpc("direct_offer_detail",{target:id}):null,client.from("organisation_memberships").select("organisation_id,organisations(name)").eq("user_id",session.data.user.id).eq("role","owner").limit(100)]);
 const buyers=((members.data??[]) as unknown as {organisation_id:string;organisations:{name:string}|{name:string}[]|null}[]).map(m=>({id:m.organisation_id,name:(Array.isArray(m.organisations)?m.organisations[0]?.name:m.organisations?.name)??m.organisation_id}));
 const item=offer?.data as DirectOffer|null;
 return <main className="mx-auto grid max-w-2xl gap-4 px-4 py-8"><Link className="underline" href={root+"/shop"}>{t("Back to shop","दुकान पर वापस")}</Link><h1 className="text-3xl font-semibold">{t("Fixed-price checkout","निश्चित मूल्य चेकआउट")}</h1>
 {q.status==="error"&&<p role="alert">{t("Checkout failed. Check stock, permissions and current price; reopen the shop.","चेकआउट विफल। स्टॉक, अनुमति और मूल्य जाँचें।")}</p>}
 {members.error||offer?.error?<p role="alert">{t("Could not load checkout.","चेकआउट लोड नहीं हुआ।")}</p>:!item?<p>{t("Select an active offer from the shop.","दुकान से सक्रिय ऑफर चुनें।")}</p>:!buyers.length?<section className="technical-panel"><h2>{t("Set up your buying account","अपना खरीद खाता बनाएँ")}</h2><p>{t("This checkout needs a buying account to record your order. Create it once and return to this offer.","ऑर्डर दर्ज करने के लिए खरीद खाता आवश्यक है। एक बार बनाएँ और इस ऑफर पर वापस आएँ।")}</p><Link className="language-link home-primary" href={root+"/account?"+new URLSearchParams({next})}>{t("Set up and continue","बनाएँ और आगे बढ़ें")}</Link></section>:<section className="retail-checkout"><div className="technical-panel"><h2 className="text-xl font-semibold">{item.name} · {item.pack_kg} kg</h2><p>{item.supplier_name} · {item.city} · {item.lead_days} {t("days","दिन")}</p><p>{item.terms}</p><p>{t("Payment and delivery address are recorded in the issued order. No online gateway is active.","भुगतान और डिलीवरी पता जारी ऑर्डर में दर्ज करें। ऑनलाइन गेटवे सक्रिय नहीं है।")}</p></div><div className="technical-panel"><DirectCheckout locale={locale} offer={item} buyers={buyers} requestKey={randomUUID()}/></div></section>}
 </main>;
}
