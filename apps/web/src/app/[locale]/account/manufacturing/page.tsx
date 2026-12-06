import {changeCapacity} from "../../../../server/modules/manufacturing/capacity-actions";
import {PrivateLabelStudio,type LabelDraft,type LabelReview} from "../../../../components/private-label-studio";
import {ManufacturingExecution,type Agreement,type Schedule,type InputLot} from "../../../../components/manufacturing-execution";
import {ManufacturingBom,type BomVersion} from "../../../../components/manufacturing-bom";
import {randomUUID} from "node:crypto";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {isLocale} from "../../../../locales/messages";
import {manufacturingCopy} from "../../../../locales/manufacturing";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";
import {updateManufacturing} from "../../../../server/modules/manufacturing/actions";
import {SubmitButton} from "../../../../components/submit-button";
export const dynamic="force-dynamic";
type Project={id:string;buyer_id:string;manufacturer_id:string;kind:"contract"|"private_label";product:string;quantity_kg:number;packaging:string;requirements:string;needed_by:string;status:"open"|"selected"|"closed";selected_revision:number|null};
type Quote={revision:number;production_cost:number;setup_cost:number;packaging_cost:number;freight_cost:number;tax_cost:number;total:number;lead_days:number;valid_until:string;terms:string};
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export default async function Manufacturing({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{project?:string;status?:string;maker?:string;kind?:string}>}){
 const {locale}=await params;if(!isLocale(locale))notFound();const c=manufacturingCopy[locale],root=`/${locale}`,t=(en:string,hi:string)=>locale==="hi"?hi:en;
 const client=await identityClient();const session=client?await verifiedSession(client):undefined;
 const search=await searchParams;
 const requestKind=search.kind==="private_label"?"private_label":search.kind==="contract"?"contract":"";
 const maker=typeof search.maker==="string"&&uuid.test(search.maker)?search.maker:"";
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login"+(maker?"?"+new URLSearchParams({next:root+"/account/manufacturing?maker="+maker+(requestKind?"&kind="+requestKind:"")}):""));
 const selected=typeof search.project==="string"&&uuid.test(search.project)?search.project:"";
 const [members,directory,projects,detail,quotes]=await Promise.all([
 client.from("organisation_memberships").select("organisation_id,role,organisations(name)").eq("user_id",session.data.user.id),
 client.rpc("manufacturer_directory"),
 client.from("manufacturing_projects").select("id,product,kind,status").order("created_at",{ascending:false}).limit(50),
 selected?client.from("manufacturing_projects").select("*").eq("id",selected).maybeSingle():null,
 selected?client.from("manufacturing_quotes").select("revision,production_cost,setup_cost,packaging_cost,freight_cost,tax_cost,total,lead_days,valid_until,terms").eq("project_id",selected).order("revision",{ascending:false}).limit(50):null
 ]);
 const memberships=members.data??[],roles=new Map(memberships.map(m=>[m.organisation_id,m.role])),editors=memberships.filter(m=>["owner","manager"].includes(m.role));
 const makers: {id:string;name:string;city:string;region:string}[]=(directory.data??[]).filter((m:{id:string})=>!roles.has(m.id));
 const p:Project|null=detail?.data??null,history:Quote[]=quotes?.data??[],latest=history[0];
 const buyerOwner=Boolean(p&&roles.get(p.buyer_id)==="owner"&&!roles.has(p.manufacturer_id)),makerEditor=Boolean(p&&["owner","manager"].includes(roles.get(p.manufacturer_id)??"")&&!roles.has(p.buyer_id));
 const [bom,materials]=p&&makerEditor&&p.status==="selected"?await Promise.all([client.from("manufacturing_bom_versions").select("revision,expected_output_kg,input_kg,planned_material_cost,materials,note").eq("project_id",p.id).order("revision",{ascending:false}).limit(20),client.from("ingredient_listings").select("id,name").eq("organisation_id",p.manufacturer_id).order("name").limit(1000)]):[null,null];
 const [agreement,schedule]=p&&p.status==="selected"?await Promise.all([client.from("manufacturing_agreements").select("revision,reference,terms,buyer_confirmed_at,maker_confirmed_at").eq("project_id",p.id).maybeSingle(),makerEditor?client.from("manufacturing_schedules").select("bom_revision,output_listing,planned_date,output_lot_id,actual_output_kg,actual_batch,completed_at").eq("project_id",p.id).maybeSingle():null]):[null,null];
 const [machineProfiles,machines,booking]=await Promise.all([
  editors.length?client.from("organisation_business_profiles").select("organisation_id,legal_name").in("organisation_id",editors.map(m=>m.organisation_id)).eq("business_type","manufacturer"):null,
  p&&makerEditor?client.from("manufacturing_machines").select("id,code,name,daily_output_kg").eq("organisation_id",p.manufacturer_id).order("code").limit(100):null,
  p&&makerEditor?client.from("manufacturing_machine_bookings").select("machine_id,planned_on,output_kg").eq("project_id",p.id).maybeSingle():null
 ]);
 const [labels,labelReviews]=p?.kind==="private_label"?await Promise.all([client.from("private_label_drafts").select("revision,brand,product_name,net_weight_g,pack_material,ingredients,allergen_note,nutrition_note,label_note").eq("project_id",p.id).order("revision",{ascending:false}).limit(30),client.from("private_label_draft_reviews").select("revision,decision,note").eq("project_id",p.id).order("revision",{ascending:false}).limit(30)]):[null,null];
 const failed=Boolean(members.error||directory.error||projects.error||detail?.error||quotes?.error);
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const inputLots=schedule?.data&&!schedule.data.output_lot_id&&materials?.data?.length?await client.from("ingredient_stock_lots").select("id,listing_id,batch_reference,quantity_kg,best_before").in("listing_id",materials.data.map(item=>item.id)).eq("status","available").gte("best_before",today).order("best_before").limit(100):null;
 const money=new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{style:"currency",currency:"INR"});
 const makerName=(id:string)=>makers.find(m=>m.id===id)?.name??id;
 const orgName=(id:string)=>{const row=memberships.find(m=>m.organisation_id===id)?.organisations;return (Array.isArray(row)?row[0]:row)?.name??id};
 const action=updateManufacturing.bind(null,locale);
 return <main className="mx-auto grid max-w-5xl gap-6 px-6 py-12 fz-quote-workspace">
 <Link href={root+"/account"} className="underline">{c.back}</Link><header className="workspace-heading"><p className="journey-kicker">{t("Manufacturing operations","निर्माण संचालन")}</p><h1 className="text-3xl font-semibold">{c.title}</h1><p>{c.warning}</p><p className="text-sm text-[var(--muted)]">{c.limit}</p></header><nav className="detail-nav" aria-label={t("Manufacturing workspace navigation","निर्माण कार्यक्षेत्र नेविगेशन")}><a href="#new-request">{t("New request","नया अनुरोध")}</a><a href="#projects">{t("Projects","परियोजनाएँ")}</a>{p&&<a href="#project-detail">{t("Selected project","चुनी परियोजना")}</a>}</nav>{(machineProfiles?.data??[]).map(m=><Link key={m.organisation_id} href={root+"/account/manufacturing/capacity/"+m.organisation_id} className="language-link w-fit">{locale==="hi"?"उपकरण और क्षमता":"Equipment and capacity"} · {m.legal_name}</Link>)}
 {search.status==="saved"&&<p role="status">{c.saved}</p>}{search.status==="error"&&<p role="alert">{c.error}</p>}{failed&&<p role="alert">{c.load}</p>}
 <section id="new-request" className="grid gap-3 rounded-lg border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{c.request}</h2><p>{c.eligibility}</p>
 {!failed&&editors.length&&makers.length?<form action={action.bind(null,"request")} className="grid gap-3 sm:grid-cols-2 fz-request-form">
 <input type="hidden" name="project" value={randomUUID()}/>
 <label>{c.buyer}<select className="account-input" name="buyer" required>{editors.map(m=><option key={m.organisation_id} value={m.organisation_id}>{orgName(m.organisation_id)}</option>)}</select></label>
 <label>{c.manufacturer}<select className="account-input" name="maker" defaultValue={makers.some(m=>m.id===search.maker)?search.maker:undefined} required>{makers.map(m=><option key={m.id} value={m.id}>{m.name} · {m.city}, {m.region}</option>)}</select></label>
 <label>{c.kind}<select className="account-input" name="kind" defaultValue={requestKind||"contract"}><option value="contract">{c.contract}</option><option value="private_label">{c.private_label}</option></select></label>
 <label>{c.product}<input className="account-input" name="product" minLength={2} maxLength={120} required/></label>
 <label>{c.quantity}<input className="account-input" name="quantity" type="number" min="0.001" max="999999999.999" step="0.001" required/></label>
 <label>{c.needed}<input className="account-input" type="date" name="needed" min={today} required/></label>
 <label className="sm:col-span-2">{c.pack}<textarea className="account-input p-3" name="pack" minLength={3} maxLength={500} required/></label>
 <label className="sm:col-span-2">{c.details}<textarea className="account-input p-3" name="details" minLength={5} maxLength={2000} required/></label>
 <SubmitButton label={c.request} waiting={c.waiting}/></form>:!failed&&<p>{editors.length?c.empty:c.noBuyer}</p>}
 </section>
 <section id="projects" className="grid gap-3"><h2 className="text-xl font-semibold">{c.workspace}</h2>
 {Boolean(projects.data?.length)&&<div className="table-scroll" tabIndex={0} role="region" aria-label={c.workspace}><table><thead><tr><th scope="col">{c.product}</th><th scope="col">{c.kind}</th><th scope="col">{t("Status","स्थिति")}</th><th scope="col">{t("Action","कार्य")}</th></tr></thead><tbody>{(projects.data??[]).map(item=><tr key={item.id}><th scope="row">{item.product}</th><td>{c[item.kind as Project["kind"]]}</td><td><span className="admin-state">{c[item.status as Project["status"]]}</span></td><td><Link href={"?project="+item.id+"#project-detail"} aria-current={selected===item.id?"page":undefined} className="language-link">{t("Open project","परियोजना खोलें")}</Link></td></tr>)}</tbody></table></div>}{!projects.error&&!projects.data?.length&&<p>{c.empty}</p>}</section>
 {selected&&!p&&!detail?.error&&<p>{c.empty}</p>}
 {p&&<section id="project-detail" className="grid gap-4 rounded-lg border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{p.product} · {c[p.kind]}</h2><p>{orgName(p.buyer_id)} → {roles.has(p.manufacturer_id)?orgName(p.manufacturer_id):makerName(p.manufacturer_id)}</p><div className="project-facts"><div><small>{c.quantity}</small><strong>{p.quantity_kg} kg</strong></div><div><small>{c.needed}</small><strong>{p.needed_by}</strong></div><div><small>{t("Recorded status","दर्ज स्थिति")}</small><strong>{c[p.status]}</strong></div></div><p className="break-words">{p.packaging}</p><p className="break-words">{p.requirements}</p>
 {history.map(q=><article key={q.revision} className="grid gap-2 border-t border-[var(--border)] pt-3"><h3 className="font-semibold">{c.revision} {q.revision} {p.selected_revision===q.revision?"· "+c.selected:""}</h3><dl className="grid gap-2 sm:grid-cols-2">{([["production",q.production_cost],["setup",q.setup_cost],["packaging",q.packaging_cost],["freight",q.freight_cost],["tax",q.tax_cost],["total",q.total]] as const).map(([key,value])=><div key={key}><dt>{c[key]}</dt><dd>{money.format(value)}</dd></div>)}</dl><p>{c.days}: {q.lead_days} · {c.validity}: {q.valid_until}</p><p className="break-words">{q.terms}</p></article>)}
 {!failed&&p.status==="open"&&makerEditor&&<form className="grid gap-3 sm:grid-cols-2" action={action.bind(null,"quote")}><input type="hidden" name="project" value={p.id}/><input type="hidden" name="revision" value={latest?.revision??0}/>
 {(["production","setup","packaging","freight","tax"] as const).map(key=><label key={key}>{c[key]}<input className="account-input" name={key} type="number" step="0.01" min={key==="production"?"0.01":"0"} max="999999999999.99" required/></label>)}
 <label>{c.days}<input className="account-input" type="number" name="days" min="1" max="730" step="1" required/></label><label>{c.validity}<input className="account-input" type="date" name="validity" min={today} required/></label><label className="sm:col-span-2">{c.terms}<textarea className="account-input p-3" name="terms" minLength={5} maxLength={2000} required/></label><SubmitButton label={c.quote} waiting={c.waiting}/></form>}
 {!failed&&p.status==="open"&&buyerOwner&&<div className="flex flex-wrap gap-3">{latest&&latest.valid_until>=today&&p.needed_by>=today&&<form action={action.bind(null,"select")}><input type="hidden" name="project" value={p.id}/><input type="hidden" name="revision" value={latest.revision}/><SubmitButton label={c.select} waiting={c.waiting}/></form>}<form action={action.bind(null,"close")}><input type="hidden" name="project" value={p.id}/><SubmitButton label={c.close} waiting={c.waiting}/></form></div>}
 </section>}
 {p&&makerEditor&&p.status==="selected"&&<ManufacturingBom locale={locale} project={p.id} quantity={p.quantity_kg} versions={(bom?.data??[]) as BomVersion[]} materials={materials?.data??[]} failed={Boolean(bom?.error||materials?.error)}/>}
 {p&&makerEditor&&schedule?.data&&<section className="grid gap-3 rounded-lg border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{locale==="hi"?"मशीन क्षमता आवंटन":"Machine capacity assignment"}</h2>
 {machines?.error||booking?.error?<p role="alert">{c.load}</p>:<>{booking?.data?<p>{machines?.data?.find(m=>m.id===booking.data?.machine_id)?.name??booking.data.machine_id} · {booking.data.planned_on} · {booking.data.output_kg} kg</p>:<p>{locale==="hi"?"अभी मशीन आवंटित नहीं है।":"No machine assigned to this schedule."}</p>}
 {!schedule.data.completed_at&&Boolean(machines?.data?.length)&&<form action={changeCapacity.bind(null,locale,p.manufacturer_id,"assign")} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="project" value={p.id}/><label>{locale==="hi"?"मशीन":"Machine"}<select name="machine" className="account-input" defaultValue={booking?.data?.machine_id??""} required><option value="" disabled>—</option>{machines?.data?.map(m=><option key={m.id} value={m.id}>{m.code} · {m.name} · {m.daily_output_kg} kg/day</option>)}</select></label><label>{locale==="hi"?"उत्पादन तिथि":"Production date"}<input name="date" type="date" className="account-input" min={today} max={p.needed_by} defaultValue={schedule.data.planned_date>=today?schedule.data.planned_date:today} required/></label><SubmitButton label={locale==="hi"?"क्षमता आरक्षित करें":"Assign / reschedule capacity"} waiting={c.waiting}/></form>}
 <p className="text-sm">{locale==="hi"?"आवंटित रन की पूर्णता निर्धारित दिन पर दर्ज करें।":"Assigned runs must be completed on the booked date; reschedule before completion if delayed."}</p></>}
 <Link href={root+"/account/manufacturing/capacity/"+p.manufacturer_id} className="underline">{locale==="hi"?"उपकरण प्रबंधन":"Manage equipment"}</Link></section>}
 {p&&p.status==="selected"&&<ManufacturingExecution locale={locale} project={p.id} product={p.product} quantity={p.quantity_kg} today={today} needed={p.needed_by} buyerOwner={buyerOwner} makerOwner={makerEditor&&roles.get(p.manufacturer_id)==="owner"} makerEditor={makerEditor} agreement={(agreement?.data??null) as Agreement|null} schedule={(schedule?.data??null) as Schedule|null} bomRevision={bom?.data?.[0]?.revision} listings={materials?.data??[]} lots={(inputLots?.data??[]) as InputLot[]} failed={Boolean(agreement?.error||schedule?.error||bom?.error||materials?.error||inputLots?.error)}/>}
 {p?.kind==="private_label"&&<PrivateLabelStudio locale={locale} project={p.id} product={p.product} drafts={(labels?.data??[]) as LabelDraft[]} reviews={(labelReviews?.data??[]) as LabelReview[]} buyerEditor={p.status!=="closed"&&["owner","manager"].includes(roles.get(p.buyer_id)??"")&&!roles.has(p.manufacturer_id)} makerEditor={p.status!=="closed"&&makerEditor} failed={Boolean(labels?.error||labelReviews?.error)}/>}
 </main>;
}
