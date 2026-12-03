import {bomCopy} from "../locales/manufacturing-bom";
import type {Locale} from "../locales/messages";
import {updateManufacturing} from "../server/modules/manufacturing/actions";
import {SubmitButton} from "./submit-button";
type Material={id:string;name:string};
type Part={listing:string;kg:number;cost_per_kg:number};
export type BomVersion={revision:number;expected_output_kg:number;input_kg:number;planned_material_cost:number;materials:Part[];note:string};
export function ManufacturingBom({locale,project,quantity,versions,materials,failed}:{locale:Locale;project:string;quantity:number;versions:BomVersion[];materials:Material[];failed:boolean}){
 const c=bomCopy[locale],latest=versions[0],number=new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{maximumFractionDigits:3}),money=new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{style:"currency",currency:"INR"});
 const materialName=(id:string)=>materials.find(m=>m.id===id)?.name??id;
 return <section className="grid gap-4 rounded-lg border border-[var(--border)] p-4"><h2 className="text-xl font-semibold">{c.title}</h2><p>{c.note}</p>
 {failed?<p role="alert">{c.error}</p>:<>
 <p>{c.output}: {number.format(quantity)} kg</p>
 {versions.length===0&&<p>{c.none}</p>}
 {versions.map(v=><details key={v.revision} open={v.revision===latest?.revision} className="grid gap-2 rounded border border-[var(--border)] p-3"><summary className="font-semibold">{c.revision} {v.revision} · {money.format(v.planned_material_cost)}</summary><p>{c.input}: {number.format(v.input_kg)} kg · {c.output}: {number.format(v.expected_output_kg)} kg</p><p>{c.loss}: {number.format(v.input_kg-v.expected_output_kg)}</p><p>{c.cost}: {money.format(v.planned_material_cost)}</p><p className="break-words">{v.note}</p><ul className="grid gap-1">{v.materials.map(m=><li key={m.listing}>{materialName(m.listing)} · {number.format(m.kg)} kg · {money.format(m.cost_per_kg)}/kg</li>)}</ul></details>)}
 {materials.length?<form className="grid gap-3" action={updateManufacturing.bind(null,locale,"bom")}><input type="hidden" name="project" value={project}/><input type="hidden" name="revision" value={latest?.revision??0}/><input type="hidden" name="output" value={quantity}/>
 {Array.from({length:12},(_,i)=><fieldset key={i} className="grid gap-2 rounded border border-[var(--border)] p-2 sm:grid-cols-3"><legend className="px-1">{c.material} {i+1}</legend><label>{c.material}<select className="account-input" name={"material"+i} defaultValue={latest?.materials[i]?.listing??""} required={i===0}><option value="">{c.skip}</option>{materials.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><label>{c.kg}<input className="account-input" name={"kg"+i} type="number" min="0.001" max="999999999.999" step="0.001" defaultValue={latest?.materials[i]?.kg} required={i===0}/></label><label>{c.price}<input className="account-input" name={"price"+i} type="number" min="0" max="9999999999.99" step="0.01" defaultValue={latest?.materials[i]?.cost_per_kg} required={i===0}/></label></fieldset>)}
 <label>{c.planNote}<textarea className="account-input p-3" name="note" minLength={3} maxLength={1000} defaultValue={latest?.note} required/></label><SubmitButton label={c.save} waiting={c.wait}/></form>:<p>{c.empty}</p>}
 </>}
 </section>;
}
