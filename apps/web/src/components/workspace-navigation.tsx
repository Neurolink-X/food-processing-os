"use client";
import Link,{useLinkStatus} from "next/link";
import {usePathname} from "next/navigation";
function NavigationPending(){const {pending}=useLinkStatus();return pending?<span className="fz-nav-pending" role="status" aria-label="Loading…"/>:null;}
export function WorkspaceNavigation({locale,allowed,admin=false}:{locale:"en"|"hi";allowed:string[];admin?:boolean}){
 const root="/"+locale+"/account",path=usePathname(),t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const links=[["",admin?t("My account","मेरा खाता"):t("Overview","अवलोकन")],["/rfqs",t("Orders & quotes","ऑर्डर और कोटेशन")],["/checkout",t("Procurement checkout","खरीद चेकआउट")],["/manufacturing",t("Manufacturing","निर्माण")],["/sourcing",t("Sourcing & trade","सोर्सिंग और व्यापार")],["/warehouses",t("Warehouses","गोदाम")],["/services",t("Quality & packaging","गुणवत्ता और पैकेजिंग")],["/research",t("Research","अनुसंधान")],["/analytics",t("Analytics","विश्लेषण")],["/billing",t("Billing","बिलिंग")],["/notifications",t("Notifications","सूचनाएँ")],["/control",t("Admin dashboard","प्रशासन डैशबोर्ड")],["/platform",t("Platform settings","प्लेटफ़ॉर्म सेटिंग")],["/reviews",t("Business verification","व्यवसाय सत्यापन")],["/evidence",t("Evidence review","प्रमाण समीक्षा")],["/master-catalog",t("Master catalogue","मास्टर कैटलॉग")],["/export-review",t("Export review","निर्यात समीक्षा")],["/disputes",t("Order disputes","ऑर्डर विवाद")]];
 const ordered=admin?["/control","/disputes","/billing","/platform","/reviews","/evidence","/master-catalog","/export-review",""]:[];
 const visible=links.filter(([href])=>allowed.includes(href)).sort((a,b)=>admin?(ordered.indexOf(a[0])<0?99:ordered.indexOf(a[0]))-(ordered.indexOf(b[0])<0?99:ordered.indexOf(b[0])):0);
 return <aside className="workspace-side"><p className="workspace-side-title">{admin?t("Admin tools","प्रशासन उपकरण"):t("Operations","संचालन")}</p><nav aria-label={t("Workspace navigation","कार्यक्षेत्र नेविगेशन")}>{visible.map(([href,label])=><Link href={root+href} key={href} prefetch={false} aria-current={path===root+href?"page":undefined}>{label}<NavigationPending/></Link>)}</nav></aside>;
}
