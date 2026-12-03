import {changeAdvancedCatalog} from "../../../../server/modules/catalog/advanced-actions";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {masterCopy} from "../../../../locales/master-catalog";
import {identityClient} from "../../../../server/modules/identity/client";
import {changeMaster} from "../../../../server/modules/catalog/master-actions";
import {SubmitButton} from "../../../../components/submit-button";
export const dynamic="force-dynamic";
export default async function MasterAdmin({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{status?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=masterCopy[locale],root=`/${locale}`;
 const client=await identityClient();const session=await client?.auth.getUser();if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 if(!(await client.rpc("can_review_business_profiles")).data)notFound();
 const [categories,products]=await Promise.all([client.from("ingredient_categories").select("id,name_en,name_hi").order("name_en"),client.from("master_ingredients").select("id,category_id,name_en,name_hi,specification").order("name_en").limit(100)]);
 const {status}=await searchParams;
 const names=<><label>{c.english}<input name="en" className="account-input" minLength={2} maxLength={120} required/></label><label>{c.hindi}<input name="hi" className="account-input" minLength={2} maxLength={120} required/></label></>;
 return <main className="mx-auto grid max-w-4xl gap-6 px-6 py-12"><Link className="underline" href={root+"/account"}>{c.back}</Link><h1 className="text-3xl font-semibold">{c.admin}</h1>
 {status==="saved"&&<p role="status">{c.saved}</p>}{(status==="failed"||categories.error||products.error)&&<p role="alert">{c.error}</p>}
 <section className="grid gap-3 rounded-lg border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{c.addCategory}</h2><form className="grid gap-3" action={changeMaster.bind(null,locale,"category","")}>{names}<SubmitButton label={c.addCategory} waiting={c.wait}/></form></section>
 {Boolean(categories.data?.length)&&<section className="grid gap-3 rounded-lg border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{c.addProduct}</h2><form className="grid gap-3" action={changeMaster.bind(null,locale,"product","")}><label>{c.category}<select name="category" className="account-input" required>{categories.data?.map(item=><option key={item.id} value={item.id}>{locale==="hi"?item.name_hi:item.name_en}</option>)}</select></label>{names}<label>{c.spec}<textarea name="spec" className="account-input p-3" minLength={10} maxLength={1000} required/></label><SubmitButton label={c.addProduct} waiting={c.wait}/></form></section>}
 {Boolean(categories.data?.length)&&<section className="grid gap-3 rounded-lg border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{locale==="hi"?"श्रेणी गुण परिभाषित करें":"Define category attributes"}</h2><form action={changeAdvancedCatalog.bind(null,locale,"","definition")} className="grid gap-3 sm:grid-cols-2"><label>{c.category}<select name="category" className="account-input" required>{categories.data?.map(item=><option key={item.id} value={item.id}>{locale==="hi"?item.name_hi:item.name_en}</option>)}</select></label><label>{locale==="hi"?"गुण कोड":"Attribute code"}<input name="code" className="account-input" pattern="[a-z][a-z0-9_]{1,39}" required/></label>{names}<label>{locale==="hi"?"मान प्रकार":"Value type"}<select name="kind" className="account-input"><option value="text">Text</option><option value="number">Number</option><option value="boolean">Yes/No</option></select></label><label>{locale==="hi"?"संख्या इकाई (वैकल्पिक)":"Numeric unit (optional)"}<input name="unit" className="account-input" maxLength={30}/></label><SubmitButton label={locale==="hi"?"गुण बनाएँ":"Create attribute"} waiting={c.wait}/></form></section>}
 <section className="grid gap-3"><h2 className="text-xl font-semibold">{c.title}</h2>{products.data?.map(item=><article key={item.id} className="rounded-lg border border-[var(--border)] p-3"><h3 className="font-semibold">{item.name_en} · {item.name_hi}</h3><p className="break-words">{item.specification}</p></article>)}{!products.error&&!products.data?.length&&<p>{c.empty}</p>}</section></main>;
}
