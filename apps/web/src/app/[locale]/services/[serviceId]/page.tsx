import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@supabase/supabase-js";
import {isLocale} from "../../../../locales/messages";
import {publicBusinessMode} from "../../../../server/modules/platform/mode-read";
import {DirectoryMasthead} from "../../../../components/directory-masthead";
export const dynamic="force-dynamic";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
type Service={id:string;title:string;scope:string;provider_name:string;city:string;valid_until:string};
export default async function ServiceDetail({params,searchParams}:{params:Promise<{locale:string;serviceId:string}>;searchParams:Promise<{kind?:string}>}){
 const {locale,serviceId}=await params;if(!isLocale(locale)||!uuid.test(serviceId))notFound();
 const q=await searchParams;if(q.kind!=="laboratory"&&q.kind!=="packaging")notFound();
 const kind=q.kind,mode=await publicBusinessMode();if(!mode?.capabilities.includes(kind))notFound();
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale,back=root+"/services?kind="+kind;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const result=url&&key?await createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).rpc("industry_service_directory",{service_kind:kind}):null;
 const row=(result?.data as Service[]|null)?.find(o=>o.id===serviceId);
 if(result&&!result.error&&!row)notFound();
 return <main className="site-shell public-page fz-service-detail"><Link href={back} className="fz-back">{t("← Back to services","← सेवाओं पर लौटें")}</Link>{!row||result?.error?<section className="empty-panel" role="alert"><h1>{t("Service details unavailable","सेवा विवरण उपलब्ध नहीं")}</h1><Link href={back} className="fz-outline-button">{t("Return to directory","निर्देशिका पर लौटें")}</Link></section>:<>
 <DirectoryMasthead locale={locale} title={row.title} description={[row.provider_name,row.city].filter(Boolean).join(" · ")} eyebrow={kind==="laboratory"?t("Food testing","खाद्य परीक्षण"):t("Packaging services","पैकेजिंग सेवाएँ")}/>
 <div className="technical-layout"><div className="grid gap-4"><section className="technical-panel"><h2>{t("Published service scope","प्रकाशित सेवा दायरा")}</h2><p className="whitespace-pre-wrap break-words">{row.scope}</p><dl><div><dt>{t("Provider","प्रदाता")}</dt><dd>{row.provider_name}</dd></div><div><dt>{t("Location","स्थान")}</dt><dd>{row.city||"—"}</dd></div><div><dt>{t("Published validity","प्रकाशित वैधता")}</dt><dd>{row.valid_until}</dd></div></dl></section><section className="technical-panel"><h2>{t("Prepare your requirements","अपनी आवश्यकताएँ तैयार करें")}</h2><p>{kind==="laboratory"?t("Specify the food matrix, tests, sample quantity, turnaround time and applicable methods.","खाद्य नमूना, परीक्षण, मात्रा, समय और लागू विधियाँ तय करें।"):t("Specify the food product, material, dimensions, order quantity and delivery timeline.","खाद्य उत्पाद, सामग्री, आकार, ऑर्डर मात्रा और डिलीवरी समय तय करें।")}</p><p>{t("Confirm relevant evidence, scope and final price with the provider before acceptance.","स्वीकृति से पहले प्रदाता से संबंधित प्रमाण, दायरा और अंतिम मूल्य की पुष्टि करें।")}</p></section></div><aside className="technical-panel commercial-panel"><h2>{t("Request a quotation","कोटेशन अनुरोध")}</h2><p>{t("Send your requirements directly to the selected provider through the secure business workflow.","सुरक्षित व्यवसाय कार्यप्रवाह से चुने प्रदाता को आवश्यकताएँ भेजें।")}</p><Link className="fz-lime-button" href={root+"/account/services?offer="+row.id}>{t("Continue to request","अनुरोध जारी रखें")}<span aria-hidden="true">↗</span></Link><Link className="fz-outline-button" href={back}>{t("Compare other services","अन्य सेवाएँ तुलना करें")}</Link></aside></div></>}</main>;
}
