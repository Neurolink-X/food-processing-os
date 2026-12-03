import Link from "next/link";
import {DirectoryMasthead} from "../../../../components/directory-masthead";
import {notFound} from "next/navigation";
import {createClient} from "@supabase/supabase-js";
import {isLocale} from "../../../../locales/messages";
import {publicBusinessMode} from "../../../../server/modules/platform/mode-read";
export const dynamic="force-dynamic";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export default async function ManufacturerProfile({params,searchParams}:{params:Promise<{locale:string;manufacturerId:string}>;searchParams:Promise<{kind?:string}>}){
 const {locale,manufacturerId}=await params;if(!isLocale(locale)||!uuid.test(manufacturerId))notFound();
 const requestKind=(await searchParams).kind==="private_label"?"private_label":"contract";
 const root="/"+locale,t=(en:string,hi:string)=>locale==="hi"?hi:en,mode=await publicBusinessMode();
 if(!mode?.capabilities.some(c=>c==="contract"||c==="private_label"))notFound();
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const result=url&&key?await createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).rpc("manufacturer_directory"):null;
 const row=(result?.data as {id:string;name:string;city:string;region:string}[]|null)?.find(m=>m.id===manufacturerId);
 if(result&&!result.error&&!row)notFound();
 return <main className="site-shell public-page"><Link className="underline w-fit" href={root+"/manufacturers"}>{t("Back to manufacturers","निर्माताओं पर वापस")}</Link>{!row||result?.error?<section className="empty-panel" role="alert"><h1>{t("Manufacturer profile unavailable","निर्माता प्रोफ़ाइल उपलब्ध नहीं")}</h1><p>{t("Try the directory again.","निर्देशिका फिर देखें।")}</p></section>:<><DirectoryMasthead locale={locale} title={row.name} description={[row.city,row.region].filter(Boolean).join(", ")} eyebrow={t("Manufacturer profile","निर्माता प्रोफ़ाइल")}/><div className="technical-layout"><section className="technical-panel"><h2>{t("Published business information","प्रकाशित व्यवसाय जानकारी")}</h2><dl><div><dt>{t("Organisation","संगठन")}</dt><dd>{row.name}</dd></div><div><dt>{t("City","शहर")}</dt><dd>{row.city||"—"}</dd></div><div><dt>{t("Region","क्षेत्र")}</dt><dd>{row.region||"—"}</dd></div></dl><h2>{t("Due diligence before production","निर्माण से पहले जाँच")}</h2><p>{t("Ask the manufacturer for the actual facility location, product and process capabilities, capacity, minimum order, lead time, equipment and current certification evidence. These are not published in this directory profile.","निर्माता से वास्तविक सुविधा, प्रक्रिया, क्षमता, न्यूनतम ऑर्डर, समय, उपकरण और वर्तमान प्रमाणपत्र माँगें। ये विवरण इस प्रोफ़ाइल में प्रकाशित नहीं हैं।")}</p></section><aside className="technical-panel commercial-panel"><h2>{t("Start a manufacturing project","निर्माण परियोजना शुरू करें")}</h2><p>{t("Submit non-confidential product requirements. Review commercial terms and evidence before approving any production.","गैर-गोपनीय आवश्यकताएँ दें। उत्पादन स्वीकृति से पहले शर्तें और प्रमाण जाँचें।")}</p><Link className="fz-lime-button" href={root+"/account/manufacturing?maker="+row.id+"&kind="+requestKind}>{t("Request manufacturing quotation","निर्माण कोटेशन माँगें")}</Link></aside></div></>}</main>;
}
