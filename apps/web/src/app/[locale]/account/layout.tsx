import type { Metadata } from "next";
import Link from "next/link";
import {WorkspaceNavigation} from "../../../components/workspace-navigation";
import {identityClient,verifiedSession} from "../../../server/modules/identity/client";
import {accountJourney} from "../../../server/modules/identity/journey";
import {endSession} from "../../../server/modules/identity/actions";
import {workspacePaths} from "../../../lib/workspace-roles";
export const metadata: Metadata = { robots: { index:false,follow:false } };
export default async function PrivateLayout({children,params}:{children:React.ReactNode;params:Promise<{locale:string}>}) {
 const {locale}=await params,hi=locale==="hi",root="/"+locale;
 const client=await identityClient(),user=(client?await verifiedSession(client):null)?.data.user;
 const journey=client&&user?.email_confirmed_at&&!user.is_anonymous?await accountJourney(client,user.id):null;
 const business=journey?.business===true||journey?.admin===true;
 const label=journey?.admin?(journey.access.root===true?(hi?"मुख्य प्रशासक":"Super Admin"):(hi?"प्रशासन":"Administration")):business?(hi?"व्यवसाय कार्यक्षेत्र":"Business workspace"):(hi?"मेरा खाता":"My account");
 return <div className={"workspace-shell"+(business?"":" fz-personal-shell")+(journey?.admin?" fz-admin-shell":"")}><div className="workspace-top fz-workspace-top"><Link href={root+"/account"+(journey?.admin?"/control":"")}>{label}</Link><div className="fz-workspace-actions"><Link href={root}>{hi?"होम":"Home"}</Link>{journey?.admin&&<form action={endSession.bind(null,locale)}><button type="submit">{hi?"साइन आउट":"Sign out"}</button></form>}</div></div><div className="workspace-frame">{business&&journey&&<WorkspaceNavigation locale={hi?"hi":"en"} allowed={workspacePaths(journey)} admin={journey.admin}/>}{children}</div></div>;
}
