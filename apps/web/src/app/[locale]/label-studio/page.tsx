import {PublicBusinessDirectory} from "../../../components/public-business-directory";
import {PageEditorial} from "../../../components/page-editorial";
import {DirectoryMasthead} from "../../../components/directory-masthead";
import Link from "next/link";
import {notFound} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {labelStudioCopy} from "../../../locales/label-studio";
import {LabelStudio} from "../../../components/label-studio";
export default async function LabelStudioPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();
 const c=labelStudioCopy[locale];
 return <main className="site-shell public-page studio-page">
  <Link className="underline" href={`/${locale}/manufacturers`}>{c.back}</Link>
  <DirectoryMasthead locale={locale} title={c.title} description={c.intro} eyebrow={locale==="hi"?"उत्पाद विकास":"Product development"} visual="label" quoteKind="private-label"/>
  <LabelStudio locale={locale}/>
 
 <PublicBusinessDirectory locale={locale} sector="private-label"/>
 <PageEditorial locale={locale} kind="studio"/>
 </main>;
}
