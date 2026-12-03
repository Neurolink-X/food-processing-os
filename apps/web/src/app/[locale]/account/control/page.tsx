import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "../../../../locales/messages";
import { identityClient } from "../../../../server/modules/identity/client";

export const dynamic = "force-dynamic";
export default async function ControlCentre({params}:{params:Promise<{locale:string}>}) {
  const {locale}=await params;
  if(!isLocale(locale)) notFound();
  const root="/"+locale+"/account";
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const client=await identityClient();
  const session=await client?.auth.getUser();
  if(!client||!session?.data.user?.email_confirmed_at) redirect("/"+locale+"/auth/login");
  const [admin, reviewer, trade]=await Promise.all([
    client.rpc("can_manage_business_mode"),
    client.rpc("can_review_business_profiles"),
    client.rpc("can_review_export_documents"),
  ]);
  if(admin.error||admin.data!==true) notFound();
  const links=[
    {path:"/platform",label:t("Business mode configuration","व्यवसाय मोड सेटिंग"),show:true},
    {path:"/billing",label:t("Commercial fees and subscription records","व्यावसायिक शुल्क और सदस्यता रिकॉर्ड"),show:true},
    {path:"/reviews",label:t("Organisation verification","संगठन सत्यापन"),show:reviewer.data===true&&!reviewer.error},
    {path:"/evidence",label:t("Supplier evidence review","आपूर्तिकर्ता प्रमाण समीक्षा"),show:reviewer.data===true&&!reviewer.error},
    {path:"/master-catalog",label:t("Master catalogue management","मास्टर कैटलॉग प्रबंधन"),show:reviewer.data===true&&!reviewer.error},
    {path:"/export-review",label:t("Export document review","निर्यात दस्तावेज़ समीक्षा"),show:trade.data===true&&!trade.error},
  ];
  return <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
    <Link href={root} className="underline">{t("Account","खाता")}</Link>
    <h1 className="mt-4 text-3xl font-semibold">{t("Administration centre","प्रशासन केंद्र")}</h1>
    <p className="mt-2">{t("Only assigned capabilities are shown. This does not confer reviewer or financial permissions.","केवल अधिकृत क्षमताएँ दिखाई जाती हैं। इससे समीक्षा या वित्तीय अधिकार नहीं मिलते।")}</p>
    {(reviewer.error||trade.error)&&<p role="alert">{t("Some permissions could not be checked.","कुछ अनुमतियों की जाँच नहीं हुई।")}</p>}
    <section className="mt-6 grid gap-3 sm:grid-cols-2">{links.filter(link=>link.show).map(link=><Link className="workspace-link rounded-xl border border-[var(--border)] p-4 font-semibold" key={link.path} href={root+link.path}>{link.label}</Link>)}</section>
  </main>;
}

