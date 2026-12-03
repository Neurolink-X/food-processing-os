import {IndustryVisual,hasIndustryVisual,type IndustryVisualName} from "./industry-visual";
type Visual=IndustryVisualName;
export function DirectoryMasthead({locale,title,description,eyebrow,visual}:{locale:"en"|"hi";title:string;description:string;eyebrow:string;visual?:Visual}){
 return <header className={"directory-masthead"+(visual&&hasIndustryVisual(visual)?" with-photo":"")}><div><span className="journey-kicker">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{visual&&<IndustryVisual locale={locale} name={visual}/>}</header>;
}
