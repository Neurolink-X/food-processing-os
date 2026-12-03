"use client";

import {useState,type FormEvent} from "react";
import type {DiscoverySector} from "../lib/discovery-types";

type Locale="en"|"hi";
type Field={name:string;en:string;hi:string;placeholderEn:string;placeholderHi:string;max:number;required?:boolean};

const commonFields:readonly Field[]=[
  {name:"product",en:"Product or service",hi:"उत्पाद या सेवा",placeholderEn:"What do you need?",placeholderHi:"आपको क्या चाहिए?",max:120,required:true},
  {name:"quantity",en:"Quantity and unit",hi:"मात्रा और इकाई",placeholderEn:"e.g. 500 kg or 2,000 packs",placeholderHi:"जैसे 500 किलो या 2,000 पैक",max:100,required:true},
  {name:"location",en:"Delivery location",hi:"डिलीवरी स्थान",placeholderEn:"City and postcode",placeholderHi:"शहर और पिनकोड",max:120,required:true},
  {name:"deadline",en:"Required delivery date",hi:"आवश्यक डिलीवरी तिथि",placeholderEn:"Target date or lead time",placeholderHi:"लक्षित तिथि या समय",max:100}
];

const specificFields:Record<DiscoverySector,readonly Field[]>={
  ingredients:[
    {name:"grade",en:"Grade and specifications",hi:"ग्रेड और विनिर्देश",placeholderEn:"Variety, moisture, particle size or recipe application",placeholderHi:"किस्म, नमी, कण आकार या रेसिपी उपयोग",max:400},
    {name:"evidence",en:"Sample and quality evidence",hi:"नमूना और गुणवत्ता प्रमाण",placeholderEn:"Sample, batch COA, allergen information",placeholderHi:"नमूना, बैच COA, एलर्जी जानकारी",max:300}
  ],
  manufacturing:[
    {name:"format",en:"Product format and pack size",hi:"उत्पाद स्वरूप और पैक आकार",placeholderEn:"Recipe type, variant, finished pack",placeholderHi:"रेसिपी प्रकार, वेरिएंट, तैयार पैक",max:400},
    {name:"pilot",en:"Pilot and production expectations",hi:"पायलट और निर्माण अपेक्षा",placeholderEn:"Pilot quantity, target batch size and quality checks",placeholderHi:"पायलट मात्रा, बैच आकार और गुणवत्ता जाँच",max:400}
  ],
  "private-label":[
    {name:"brand",en:"Brand and product concept",hi:"ब्रांड और उत्पाद अवधारणा",placeholderEn:"Product type, pack size and target customer",placeholderHi:"उत्पाद प्रकार, पैक और लक्षित ग्राहक",max:400},
    {name:"artwork",en:"Recipe and packaging support",hi:"रेसिपी और पैकेजिंग सहायता",placeholderEn:"Existing or custom recipe, artwork and printed samples",placeholderHi:"मौजूदा या कस्टम रेसिपी, आर्टवर्क और प्रिंट नमूने",max:400}
  ],
  packaging:[
    {name:"material",en:"Pack material and dimensions",hi:"पैक सामग्री और आकार",placeholderEn:"Product, pack format, dimensions and filling conditions",placeholderHi:"उत्पाद, पैक स्वरूप, आकार और भरने की स्थिति",max:400},
    {name:"print",en:"Printing and testing",hi:"प्रिंटिंग और परीक्षण",placeholderEn:"Colours, trial sample and food-contact evidence",placeholderHi:"रंग, ट्रायल नमूना और खाद्य संपर्क प्रमाण",max:400}
  ],
  laboratory:[
    {name:"matrix",en:"Food sample and test purpose",hi:"खाद्य नमूना और परीक्षण उद्देश्य",placeholderEn:"Product matrix and purpose of test",placeholderHi:"उत्पाद नमूना और परीक्षण उद्देश्य",max:400},
    {name:"tests",en:"Required tests and report needs",hi:"आवश्यक परीक्षण और रिपोर्ट",placeholderEn:"Test scope, method or destination requirements",placeholderHi:"परीक्षण दायरा, विधि या गंतव्य आवश्यकता",max:400}
  ],
  farm:[
    {name:"crop",en:"Crop variety and grade",hi:"फसल किस्म और ग्रेड",placeholderEn:"Variety, maturity and quality needs",placeholderHi:"किस्म, पकाव और गुणवत्ता",max:400},
    {name:"collection",en:"Collection and transport",hi:"संग्रह और परिवहन",placeholderEn:"Collection point, packing and transport responsibility",placeholderHi:"संग्रह स्थान, पैकिंग और परिवहन जिम्मेदारी",max:400}
  ],
  retail:[
    {name:"packs",en:"Pack and assortment requirements",hi:"पैक और उत्पाद श्रेणी",placeholderEn:"Pack sizes, brands and required assortment",placeholderHi:"पैक आकार, ब्रांड और श्रेणी",max:400},
    {name:"terms",en:"Delivery and invoice needs",hi:"डिलीवरी और बिल की आवश्यकता",placeholderEn:"Delivery postcode, invoice and remaining shelf life",placeholderHi:"डिलीवरी पिनकोड, बिल और बची शेल्फ लाइफ",max:400}
  ]
};

export function RequirementsBuilder({locale,sector,business}:{locale:Locale;sector:DiscoverySector;business?:string}){
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const [draft,setDraft]=useState("");
  const [copied,setCopied]=useState(false);
  const fields=[...commonFields,...specificFields[sector]];
  function prepare(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    const lines=fields.map(field=>{
      const value=String(values.get(field.name)??"").trim().slice(0,field.max);
      return value?(locale==="hi"?field.hi:field.en)+": "+value:"";
    }).filter(Boolean);
    setDraft([
      business?t("Hello "+business+",","नमस्ते "+business+","):t("Hello,","नमस्ते,"),
      t("Please share your current offer for the following requirement.","कृपया नीचे दी गई आवश्यकता के लिए वर्तमान मूल्य और शर्तें बताएँ।"),
      ...lines,
      t("Please confirm full price, minimum order, availability, delivery, payment terms and applicable quality evidence.","कृपया पूरी कीमत, न्यूनतम ऑर्डर, उपलब्धता, डिलीवरी, भुगतान और लागू गुणवत्ता प्रमाण बताएँ।")
    ].join("\n"));
    setCopied(false);
  }
  async function copy(){
    try{
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    }catch{
      setCopied(false);
    }
  }
  return (
    <section className="fz-requirement-builder" aria-labelledby="requirement-title">
      <h2 id="requirement-title">{t("Prepare your buying requirement","अपनी खरीद आवश्यकता तैयार करें")}</h2>
      <p>{t("Create a clear message for a supplier. Nothing is sent or stored by FoodZeno when you prepare this message.","सप्लायर के लिए स्पष्ट संदेश बनाएँ। संदेश तैयार करने पर FoodZeno कुछ भेजता या स्टोर नहीं करता।")}</p>
      <form onSubmit={prepare} className="fz-requirement-form">
        {fields.map(field=>(
          <label key={field.name}>
            {locale==="hi"?field.hi:field.en}
            {field.max>150?(
              <textarea name={field.name} maxLength={field.max} rows={3} placeholder={locale==="hi"?field.placeholderHi:field.placeholderEn}/>
            ):(
              <input name={field.name} maxLength={field.max} required={field.required} placeholder={locale==="hi"?field.placeholderHi:field.placeholderEn}/>
            )}
          </label>
        ))}
        <button type="submit" className="fz-lime-button">{t("Prepare message","संदेश तैयार करें")} ↗</button>
      </form>
      {draft&&(
        <div className="fz-prepared-message">
          <label htmlFor="prepared-requirement">{t("Review and copy your message","संदेश जाँचें और कॉपी करें")}</label>
          <textarea id="prepared-requirement" value={draft} rows={10} onChange={event=>{setDraft(event.currentTarget.value);setCopied(false);}}/>
          <button type="button" className="fz-outline-button" onClick={copy}>{t("Copy message","संदेश कॉपी करें")}</button>
          <p role="status">{copied?t("Copied. You can send it through your chosen contact channel.","कॉपी हो गया। अपने चुने संपर्क माध्यम से भेजें।"):t("If copying is unavailable, select and copy the text manually.","कॉपी उपलब्ध न हो तो टेक्स्ट चुनकर कॉपी करें।")}</p>
        </div>
      )}
    </section>
  );
}
