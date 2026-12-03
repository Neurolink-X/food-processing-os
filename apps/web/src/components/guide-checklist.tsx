"use client";

import {useState} from "react";
import type {LocalizedText} from "../lib/discovery-types";

export function GuideChecklist({locale,items}:{locale:"en"|"hi";items:readonly LocalizedText[]}){
  const [completed,setCompleted]=useState<readonly number[]>([]);
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const count=completed.length;
  return (
    <section className="fz-guide-checklist" aria-labelledby="checklist-title">
      <div className="fz-checklist-header">
        <div>
          <h2 id="checklist-title">{t("Your readiness checklist","आपकी तैयारी सूची")}</h2>
          <p>{t("Use these checks to plan your next action. This is a personal checklist, not a certification.","अगले कदम की योजना के लिए सूची उपयोग करें। यह व्यक्तिगत सूची है, प्रमाणपत्र नहीं।")}</p>
        </div>
        <strong aria-live="polite">{count} / {items.length}</strong>
      </div>
      <progress value={count} max={items.length} aria-label={t("Checklist progress","सूची प्रगति")}/>
      <div className="fz-checklist-items">
        {items.map((item,index)=>(
          <label key={item.en} className={completed.includes(index)?"is-checked":""}>
            <input
              type="checkbox"
              checked={completed.includes(index)}
              onChange={event=>{
                const checked=event.currentTarget.checked;
                setCompleted(previous=>checked?[...new Set([...previous,index])]:previous.filter(value=>value!==index));
              }}
            />
            <span>{item[locale]}</span>
          </label>
        ))}
      </div>
      <button type="button" className="fz-outline-button" onClick={()=>setCompleted([])} disabled={!count}>
        {t("Reset checklist","सूची रीसेट करें")}
      </button>
    </section>
  );
}
