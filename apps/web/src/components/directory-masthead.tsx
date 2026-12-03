import Link from "next/link";
import {IndustryVisual,hasIndustryVisual,type IndustryVisualName} from "./industry-visual";
type Visual=IndustryVisualName;
export function DirectoryMasthead({locale,title,description,eyebrow,visual,quoteKind}:{locale:"en"|"hi";title:string;description:string;eyebrow:string;visual?:Visual;quoteKind?:string}){
 const root="/"+locale,t=(en:string,hi:string)=>locale==="hi"?hi:en;
 return <header className={"directory-masthead fz-directory-hero"+(visual&&hasIndustryVisual(visual)?" with-photo":"")}><div><nav className="fz-breadcrumb" aria-label={t("Breadcrumb","पृष्ठ मार्ग")}><Link href={root}>{t("Home","होम")}</Link><span aria-hidden="true">/</span><span aria-current="page">{eyebrow}</span></nav><span className="fz-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p>{quoteKind&&<Link href={root+"/quote?"+new URLSearchParams({kind:quoteKind})} className="fz-lime-button">{t("Get a quote","कोटेशन पाएँ")}<span aria-hidden="true">↗</span></Link>}</div>{visual&&<IndustryVisual locale={locale} name={visual}/>}</header>;
}
