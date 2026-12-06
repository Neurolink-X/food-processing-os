"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
export function WorkspaceNavigation({locale,allowed}:{locale:"en"|"hi";allowed:string[]}){
 const root="/"+locale+"/account",path=usePathname(),t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const links=[["",t("Overview","अवलोकन")],["/rfqs",t("Orders & quotes","ऑर्डर और कोटेशन")],["/checkout",t("Procurement checkout","खरीद चेकआउट")],["/manufacturing",t("Manufacturing","निर्माण")],["/sourcing",t("Sourcing & trade","सोर्सिंग और व्यापार")],["/warehouses",t("Warehouses","गोदाम")],["/services",t("Quality & packaging","गुणवत्ता और पैकेजिंग")],["/research",t("Research","अनुसंधान")],["/analytics",t("Analytics","विश्लेषण")],["/billing",t("Billing","बिलिंग")],["/notifications",t("Notifications","सूचनाएँ")],["/control",t("Administration","प्रशासन")],["/platform",t("Platform settings","प्लेटफ़ॉर्म सेटिंग")],["/reviews",t("Business verification","व्यवसाय सत्यापन")],["/evidence",t("Evidence review","प्रमाण समीक्षा")],["/master-catalog",t("Master catalogue","मास्टर कैटलॉग")],["/export-review",t("Export review","निर्यात समीक्षा")],["/disputes",t("Disputes","विवाद")]];
 return <aside className="workspace-side"><p className="workspace-side-title">{t("Operations","संचालन")}</p><nav aria-label={t("Workspace navigation","कार्यक्षेत्र नेविगेशन")}>{links.filter(([href])=>allowed.includes(href)).map(([href,label])=><Link href={root+href} key={href} aria-current={path===root+href?"page":undefined}>{label}</Link>)}</nav></aside>;
}
