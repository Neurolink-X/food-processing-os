import type { Metadata } from "next";
import Link from "next/link";
import {WorkspaceNavigation} from "../../../components/workspace-navigation";
export const metadata: Metadata = { robots: { index:false,follow:false } };
export default async function PrivateLayout({children,params}:{children:React.ReactNode;params:Promise<{locale:string}>}) {
 const {locale}=await params,hi=locale==="hi";
 return <div className="workspace-shell"><div className="workspace-top"><Link href={"/"+locale+"/account"}>{hi?"व्यवसाय कार्यक्षेत्र":"Business workspace"}</Link><span>{hi?"संचालन केंद्र":"Operations centre"}</span></div><div className="workspace-frame"><WorkspaceNavigation locale={hi?"hi":"en"}/>{children}</div></div>;
}
