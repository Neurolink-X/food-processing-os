import {PageEditorial} from "../../../components/page-editorial";
import {DirectoryMasthead} from "../../../components/directory-masthead";
import Link from "next/link";
import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {siteOrigin} from "../../../lib/site-origin";
const copy={
 en:{title:"Food processing: a practical starting guide",description:"Evaluate raw materials, manufacturing yield, packaging and quality evidence before committing capital.",sections:[
  ["Start with the material","Define the intended product, raw ingredient specification, seasonality, supplier minimum quantity and storage requirements. Record actual supplier quotations; do not confuse asking prices with confirmed landed costs."],
  ["Measure yield before pricing","Use a pilot batch and record input weight, saleable output, rejects, energy, labour and packaging. Calculate cost per saleable kilogram and test sensitivity to raw material price and yield changes."],
  ["Validate quality and shelf life","Set product-specific testing and traceability requirements with a qualified food professional. Keep laboratory evidence and batch records. A packaging mockup is not a food safety or regulatory approval."],
  ["Compare procurement options","Compare suppliers on specifications, minimum quantities, lead times, quality evidence and total cost. Confirm payment and shipment details independently before releasing funds."]
 ]},
 hi:{title:"खाद्य प्रसंस्करण: व्यावहारिक शुरुआत",description:"निवेश से पहले कच्चे माल, उत्पादन उपज, पैकेजिंग और गुणवत्ता प्रमाण का मूल्यांकन करें।",sections:[
  ["कच्चे माल से शुरुआत","उत्पाद, सामग्री के विनिर्देश, मौसम, न्यूनतम खरीद और भंडारण आवश्यकताएँ तय करें। वास्तविक कोटेशन दर्ज करें।"],
  ["मूल्य तय करने से पहले उपज मापें","पायलट बैच में इनपुट वजन, बिक्री योग्य उत्पादन, खराब माल, ऊर्जा, श्रम और पैकेजिंग दर्ज करें। प्रति किलो लागत निकालें और कीमत व उपज बदलने का प्रभाव देखें।"],
  ["गुणवत्ता और शेल्फ लाइफ जाँचें","योग्य खाद्य विशेषज्ञ के साथ परीक्षण और ट्रेसबिलिटी आवश्यकताएँ तय करें। प्रयोगशाला प्रमाण और बैच रिकॉर्ड रखें। पैकेजिंग का प्रारूप कानूनी या खाद्य सुरक्षा स्वीकृति नहीं है।"],
  ["खरीद विकल्पों की तुलना करें","विनिर्देश, न्यूनतम मात्रा, समय, गुणवत्ता प्रमाण और कुल लागत की तुलना करें। भुगतान से पहले भुगतान विवरण और शिपमेंट की पुष्टि करें।"]
 ]}
};
export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata>{
 const {locale}=await params;if(!isLocale(locale))notFound();
 const c=copy[locale],origin=siteOrigin();
 return {title:c.title,description:c.description,...(origin?{alternates:{canonical:origin+"/"+locale+"/learn",languages:{en:origin+"/en/learn",hi:origin+"/hi/learn"}},openGraph:{title:c.title,description:c.description,url:origin+"/"+locale+"/learn",type:"article"}}:{})};
}
export default async function Learn({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=copy[locale];
 return <main className="site-shell public-page"><DirectoryMasthead locale={locale} title={c.title} description={c.description} eyebrow={locale==="hi"?"खाद्य उद्योग ज्ञान":"Food industry knowledge"}/><div className="knowledge-grid">{c.sections.map(([title,body])=><section key={title} className="knowledge-card"><h2 className="text-xl font-semibold">{title}</h2><p className="mt-2 leading-relaxed">{body}</p></section>)}</div><div className="mt-8 flex flex-wrap gap-4"><Link className="language-link" href={"/"+locale+"/processing-cost"}>{locale==="hi"?"लागत कैलकुलेटर":"Cost calculators"}</Link><Link className="language-link" href={"/"+locale+"/catalog"}>{locale==="hi"?"कैटलॉग":"Catalogue"}</Link></div>
 <PageEditorial locale={locale} kind="learn"/>
 </main>;
}

