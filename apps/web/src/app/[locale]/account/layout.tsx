import type { Metadata } from "next";
import Link from "next/link";
import {WorkspaceNavigation} from "../../../components/workspace-navigation";
import {identityClient} from "../../../server/modules/identity/client";
import {accountJourney} from "../../../server/modules/identity/journey";
export const metadata: Metadata = { robots: { index:false,follow:false } };
export default async function PrivateLayout({children,params}:{children:React.ReactNode;params:Promise<{locale:string}>}) {
 const {locale}=await params,hi=locale==="hi";
 const client=await identityClient(),user=(await client?.auth.getUser())?.data.user;
 const journey=client&&user?.email_confirmed_at&&!user.is_anonymous?await accountJourney(client,user.id):null;
 const business=journey?.business===true;
 return <div className={"workspace-shell"+(business?"":" fz-personal-shell")}><div className="workspace-top"><Link href={"/"+locale+"/account"}>{business?(hi?"व्यवसाय कार्यक्षेत्र":"Business workspace"):(hi?"मेरा खाता":"My account")}</Link><Link href={"/"+locale}>{hi?"होम":"Home"}</Link></div><div className="workspace-frame">{business&&<WorkspaceNavigation locale={hi?"hi":"en"}/>}<div className="fz-workspace-content">{children}</div></div></div>;
}
