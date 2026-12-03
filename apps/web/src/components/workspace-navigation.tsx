"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
export function WorkspaceNavigation({locale}:{locale:"en"|"hi"}){
 const root="/"+locale+"/account",path=usePathname(),t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const links=[["",t("Overview","अवलोकन")],["/rfqs",t("Orders & quotes","ऑर्डर और कोटेशन")],["/checkout",t("Procurement checkout","खरीद चेकआउट")],["/manufacturing",t("Manufacturing","निर्माण")],["/sourcing",t("Sourcing & trade","सोर्सिंग और व्यापार")],["/warehouses",t("Warehouses","गोदाम")],["/services",t("Quality & packaging","गुणवत्ता और पैकेजिंग")],["/research",t("Research","अनुसंधान")],["/analytics",t("Analytics","विश्लेषण")],["/billing",t("Billing","बिलिंग")],["/notifications",t("Notifications","सूचनाएँ")]];
 return <aside className="workspace-side"><p className="workspace-side-title">{t("Operations","संचालन")}</p><nav aria-label={t("Workspace navigation","कार्यक्षेत्र नेविगेशन")}>{links.map(([href,label])=><Link href={root+href} key={href} aria-current={path===root+href?"page":undefined}>{label}</Link>)}</nav></aside>;
}
