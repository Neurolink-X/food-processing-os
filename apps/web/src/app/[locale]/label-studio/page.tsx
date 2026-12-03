import Link from "next/link";
import {notFound} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {labelStudioCopy} from "../../../locales/label-studio";
import {LabelStudio} from "../../../components/label-studio";
export default async function LabelStudioPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();
 const c=labelStudioCopy[locale];
 return <main className="mx-auto grid max-w-5xl gap-5 px-6 py-12">
  <Link className="underline" href={`/${locale}/manufacturers`}>{c.back}</Link>
  <h1 className="text-3xl font-semibold">{c.title}</h1><p>{c.intro}</p>
  <LabelStudio locale={locale}/>
 </main>;
}
