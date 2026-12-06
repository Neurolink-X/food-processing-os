import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {modeCopy} from "../../../../locales/business-modes";
import {businessModes,operationalModes,isModeState} from "../../../../lib/business-modes";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";
import {saveBusinessMode} from "../../../../server/modules/platform/mode-actions";
import {SubmitButton} from "../../../../components/submit-button";
export const dynamic="force-dynamic";
export default async function PlatformMode({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{status?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=modeCopy[locale],root=`/${locale}`;
 const client=await identityClient(),session=client?await verifiedSession(client):undefined;
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 if(!(await client.rpc("can_manage_business_mode")).data)notFound();
 const result=await client.rpc("current_business_mode"),row=Array.isArray(result.data)?result.data[0]:null,mode=!result.error&&isModeState(row)?row:null;
 const {status}=await searchParams;
 return <main className="mx-auto grid max-w-3xl gap-5 px-6 py-12"><Link className="underline" href={root+"/account"}>{c.back}</Link><h1 className="text-3xl font-semibold">{c.title}</h1><p>{c.help}</p>
 {status==="saved"&&<p role="status">{c.saved}</p>}{(status==="error"||!mode)&&<p role="alert">{c.error}</p>}
 {mode&&<><p className="font-semibold">{c.active}: {c.names[mode.mode]} · {c.revision} {mode.revision}</p><form action={saveBusinessMode.bind(null,locale)} className="grid gap-4 rounded-lg border border-[var(--border)] p-4">
 <input type="hidden" name="revision" value={mode.revision}/>
 <fieldset className="grid gap-2 sm:grid-cols-2"><legend>{c.title}</legend>{businessModes.map(key=><label key={key} className="flex items-center gap-2 rounded border border-[var(--border)] p-3"><input type="radio" name="mode" value={key} defaultChecked={key===mode.mode} disabled={!operationalModes.includes(key)} required/><span>{c.names[key]}{!operationalModes.includes(key)&&<span className="block text-sm">{c.disabled}</span>}</span></label>)}</fieldset>
 <label>{c.reason}<textarea className="account-input p-3" name="reason" minLength={5} maxLength={500} required/></label><label className="flex items-start gap-2"><input type="checkbox" name="confirm" value="yes" required/>{c.confirm}</label><SubmitButton label={c.save} waiting={c.wait}/></form></>}
 </main>;
}
