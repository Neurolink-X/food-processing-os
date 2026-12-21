import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "../../../../../locales/messages";
import {identityClient,verifiedSession} from "../../../../../server/modules/identity/client";

export const dynamic = "force-dynamic";
type Metric = { orders: number; quoted_inr: string };
type Metrics = { purchases: Metric; sales: Metric; manufacturing_projects: number; checkouts: number; domestic_shipment_receipts: number };

export default async function Dashboard({ params }: { params: Promise<{ locale: string; organisationId: string }> }) {
  const { locale, organisationId: org } = await params;
  if (!isLocale(locale)) notFound();
  const root = "/" + locale + "/account";
  const hi = locale === "hi";
  const t = (en: string, hindi: string) => hi ? hindi : en;
  const client = await identityClient();
  const session = client?await verifiedSession(client):null;
  if (!client || !session?.data.user?.email_confirmed_at) redirect("/" + locale + "/auth/login");
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(org)) notFound();
  const membership = await client.from("organisation_memberships").select("role,organisations(name)").eq("organisation_id", org).eq("user_id",session.data.user.id).maybeSingle();
  if (membership.error) return <main className="p-6"><p role="alert">{t("Unable to verify membership. Try again.","सदस्यता की पुष्टि नहीं हुई। फिर प्रयास करें।")}</p></main>;
  if (!membership.data) notFound();
  const role = membership.data.role;
  const organisation = Array.isArray(membership.data.organisations) ? membership.data.organisations[0] : membership.data.organisations;
  const privileged = role === "owner" || role === "manager";
  const today = new Intl.DateTimeFormat("sv-SE",{ timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit" }).format(new Date());
  const [profile,review,result]=await Promise.all([
   client.from("organisation_business_profiles").select("business_type,revision").eq("organisation_id",org).maybeSingle(),
   client.from("organisation_business_reviews").select("status,revision").eq("organisation_id",org).order("revision",{ascending:false}).limit(1).maybeSingle(),
   privileged?client.rpc("organisation_commerce_metrics",{org,start_on:today.slice(0,7)+"-01",end_on:today}):null
  ]);
  const kind=profile.data?.business_type;
  const seller=kind==="supplier"||kind==="manufacturer";
  const metrics = (result?.data ?? null) as Metrics | null;
  const links: { path:string; label:string; detail:string }[] = [];
  function add(path:string,en:string,hindi:string,detail:string,detailHi:string) {
    links.push({path:root+path,label:t(en,hindi),detail:t(detail,detailHi)});
  }
  add("/business/"+org,"Business profile","व्यवसाय प्रोफ़ाइल","Organisation details and team settings","संगठन का विवरण और टीम सेटिंग");
  add("/rfqs","Orders, RFQs and quotations","ऑर्डर, RFQ और कोटेशन","Procurement, samples and order records","खरीद, नमूने और ऑर्डर रिकॉर्ड");
  if(kind==="manufacturer"||kind==="buyer")add("/manufacturing","Manufacturing and private label","उत्पादन और निजी लेबल","Projects, quotations and production planning","परियोजनाएँ, कोटेशन और उत्पादन योजना");
  if (seller) {
    add("/supplier/"+org,"Product management","उत्पाद प्रबंधन","Supplier listings and quality evidence","आपूर्तिकर्ता लिस्टिंग और गुणवत्ता प्रमाण");
    add("/supplier/"+org+"/stock","Inventory and batches","स्टॉक और बैच","Stock, quality release and batch records","स्टॉक, गुणवत्ता रिलीज और बैच रिकॉर्ड");
    add("/supplier/"+org+"/stock/trace","Traceability and recalls","ट्रेसबिलिटी और रिकॉल","Production genealogy and recalls","उत्पादन वंशावली और रिकॉल");
  }
  if (privileged) add("/procurement/"+org,"Procurement controls","खरीद नियंत्रण","Purchase approvals, budget and saved suppliers","खरीद स्वीकृति, बजट और सहेजे गए आपूर्तिकर्ता");
  if (kind === "buyer" && role === "owner") add("/checkout?org="+org,"Negotiated checkout","खरीद चेकआउट","Combine eligible accepted quotations","योग्य स्वीकृत कोटेशन जोड़ें");
  if(kind==="buyer"||seller||kind==="farmer_fpo")add("/warehouses","Warehouses and receiving","गोदाम और प्राप्ति","Warehouse records and inbound lots","गोदाम रिकॉर्ड और आने वाले लॉट");
  if(kind==="buyer"||kind==="supplier"||kind==="farmer_fpo")add("/sourcing","Agriculture and trade","कृषि और व्यापार","Sourcing, export and freight records","सोर्सिंग, निर्यात और माल ढुलाई रिकॉर्ड");
  if(kind==="buyer"||kind==="manufacturer"||kind==="service_provider")add("/services","Laboratory and packaging","प्रयोगशाला और पैकेजिंग","Service procurement and quality references","सेवा खरीद और गुणवत्ता संदर्भ");
  if(kind==="manufacturer"||kind==="buyer")add("/research","Research and innovation","अनुसंधान और नवाचार","Evidence and product development","प्रमाण और उत्पाद विकास");
  if (privileged) add("/finance/"+org,"Order finance and reconciliation","ऑर्डर वित्त और मिलान","Outstanding orders, confirmed refunds and external credit notes","बकाया ऑर्डर, पुष्ट वापसी और क्रेडिट नोट");
  if (privileged) add("/analytics?org="+org,"Performance reports","प्रदर्शन रिपोर्ट","Date-filtered database analytics","तिथि आधारित डेटाबेस रिपोर्ट");
  if (role === "owner") {
    add("/audit/"+org,"Audit history","ऑडिट इतिहास","Recorded organisation activity","संगठन की दर्ज गतिविधि");
    add("/billing","Fees and subscriptions","शुल्क और सदस्यता","Fee terms and manual subscription records","शुल्क शर्तें और सदस्यता रिकॉर्ड");
  }
  const labels: Record<string,string> = { buyer:t("Buyer","खरीदार"),supplier:t("Supplier","आपूर्तिकर्ता"),manufacturer:t("Manufacturer","निर्माता"),farmer_fpo:t("Farmer / FPO","किसान / FPO"),service_provider:t("Service provider","सेवा प्रदाता") };
  const roles: Record<string,string> = { owner:t("Owner","मालिक"),manager:t("Manager","प्रबंधक"),member:t("Member","सदस्य") };
  const cards = metrics ? [
    ...(seller ? [{label:t("Sales orders issued","जारी बिक्री ऑर्डर"),value:String(metrics.sales.orders),detail:"₹"+metrics.sales.quoted_inr}] : []),
    {label:t("Purchase orders issued","जारी खरीद ऑर्डर"),value:String(metrics.purchases.orders),detail:"₹"+metrics.purchases.quoted_inr},
    {label:t("Manufacturing projects created","नई उत्पादन परियोजनाएँ"),value:String(metrics.manufacturing_projects),detail:""},
    {label:t("Checkout records created","नए चेकआउट रिकॉर्ड"),value:String(metrics.checkouts),detail:""},
    {label:t("Domestic shipment receipts","घरेलू शिपमेंट प्राप्ति"),value:String(metrics.domestic_shipment_receipts),detail:""},
  ] : [];
  const sections=[
   {title:t("Commerce & procurement","व्यापार और खरीद"),matches:["/rfqs","/procurement/","/checkout","/supplier/"]},
   {title:t("Production & supply chain","उत्पादन और आपूर्ति"),matches:["/manufacturing","/warehouses","/sourcing","/services"]},
   {title:t("Finance & intelligence","वित्त और अनुसंधान"),matches:["/finance/","/analytics","/billing","/research"]},
   {title:t("Organisation & governance","संगठन और शासन"),matches:["/business/","/audit/"]}
  ].map(section=>({...section,links:links.filter(link=>section.matches.some(p=>link.path.slice(root.length).startsWith(p)))})).filter(section=>section.links.length);
  return <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
    <Link href={root} className="underline">{t("All organisations","सभी संगठन")}</Link>
    <header className="workspace-heading dashboard-heading mt-3"><p className="journey-kicker">{t("Organisation overview","संगठन अवलोकन")}</p><h1 className="text-3xl font-semibold">{organisation?.name ?? t("Business dashboard","व्यवसाय डैशबोर्ड")}</h1>
    <p className="mt-2">{kind && labels[kind] ? labels[kind] : t("Business type not configured","व्यवसाय प्रकार सेट नहीं है")} · {roles[role] ?? role}</p></header>
    {!profile.error&&!review.error&&review.data?.revision===profile.data?.revision&&review.data?.status==="approved"?<p className="fz-business-status">{t("Business profile approved internally","व्यवसाय प्रोफ़ाइल आंतरिक रूप से स्वीकृत")}</p>:!profile.error&&!review.error&&<section className="grid gap-2"><h2 className="font-semibold">{review.data?.revision===profile.data?.revision&&review.data?.status==="pending"?t("Verification pending","सत्यापन लंबित"):t("Complete business verification","व्यवसाय सत्यापन पूरा करें")}</h2><p>{t("Some commercial actions require additional verification. Check the current profile and review status.","कुछ व्यापारिक कार्यों के लिए अतिरिक्त सत्यापन आवश्यक है।")}</p><Link className="language-link" href={root+"/business/"+org}>{t("View business profile","व्यवसाय प्रोफ़ाइल देखें")}</Link></section>}{review.error&&<p role="alert">{t("Verification status unavailable","सत्यापन स्थिति उपलब्ध नहीं")}</p>}
    {profile.error && <p role="alert">{t("Business profile could not be loaded.","व्यवसाय प्रोफ़ाइल लोड नहीं हुई।")}</p>}
    {privileged && <section className="mt-8" aria-labelledby="metrics-heading">
      <h2 id="metrics-heading" className="text-xl font-semibold">{t("This month · India time","इस महीने · भारत समय")}</h2>
      <p className="mt-2 text-sm">{t("Actual database records. Order amounts are quoted commitments, not revenue or settled cash.","वास्तविक डेटाबेस रिकॉर्ड। ऑर्डर राशि कोटेशन प्रतिबद्धता है, राजस्व या प्राप्त धन नहीं।")}</p>
      {result?.error || !metrics ? <p className="mt-3" role="alert">{t("Metrics unavailable; no estimates displayed.","आँकड़े उपलब्ध नहीं हैं; कोई अनुमान नहीं दिखाया गया।")}</p> :
      <div className="dashboard-metrics">{cards.map(card=><article key={card.label} className="metric-card"><h3>{card.label}</h3><p className="mt-2 text-2xl font-semibold tabular-nums">{card.value}</p>{card.detail&&<p className="mt-1 break-all text-sm">{card.detail}</p>}</article>)}</div>}
    </section>}
    <section className="mt-8" aria-labelledby="workspace-heading">
      <h2 id="workspace-heading" className="text-xl font-semibold">{t("Operational workspaces","परिचालन कार्यक्षेत्र")}</h2>
      <p className="mt-2 text-sm">{t("Each workspace enforces its own permissions. Some open organisation selectors.","हर कार्यक्षेत्र अपने अनुमति नियम लागू करता है। कुछ में संगठन फिर चुनना होगा।")}</p>
      <div className="dashboard-groups">{sections.map(section=><section key={section.title} className="dashboard-group"><h3>{section.title}</h3><div>{section.links.map(link=><Link key={link.path} href={link.path} className="dashboard-action"><span><strong>{link.label}</strong><small>{link.detail}</small></span><span aria-hidden="true">→</span></Link>)}</div></section>)}</div>
    </section>
  </main>;
}

