import Link from "next/link";
import {IndustryVisual,hasIndustryVisual,type IndustryVisualName} from "./industry-visual";
type Visual=IndustryVisualName;
export function DirectoryMasthead({locale,title,description,eyebrow,visual,quoteKind}:{locale:"en"|"hi";title:string;description:string;eyebrow:string;visual?:Visual;quoteKind?:string}){
 const root="/"+locale,t=(en:string,hi:string)=>locale==="hi"?hi:en;
 return <header className={"directory-masthead fz-directory-hero"+(visual&&hasIndustryVisual(visual)?" with-photo":"")}><div><span className="fz-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p>{quoteKind&&<Link href={root+"/quote?"+new URLSearchParams({kind:quoteKind})} className="fz-lime-button">{t("Find suppliers","सप्लायर खोजें")}<span aria-hidden="true">↗</span></Link>}</div>{visual&&<IndustryVisual locale={locale} name={visual}/>}</header>;
}
