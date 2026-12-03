import Link from "next/link";
import {IndustryVisual} from "./industry-visual";
type Locale="en"|"hi";
type Icon="source"|"factory"|"label"|"quality"|"shop"|"people"|"idea"|"growth";
export function JourneyIcon({name}:{name:Icon}){
 const paths:Record<Icon,string>={source:"M12 21V10m0 5C5 15 3 10 3 5c6 0 9 4 9 10m0-4c0-5 4-8 9-8 0 5-3 8-9 8",factory:"M3 21V10l6 4V9l6 4V4h4l2 17H3m4-4h2m3 0h2m3 0h2",label:"M3 4h9l9 9-8 8-10-10V4zm5 4h.01",quality:"M12 3 3 7v5c0 5 4 8 9 10 5-2 9-5 9-10V7l-9-4zm-4 9 3 3 5-6",shop:"M3 10l2-6h14l2 6M4 10v10h16V10M9 20v-6h6v6M3 10c0 3 5 3 5 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 5 3 5 0",people:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-2a8 8 0 0 1 16 0v2",idea:"M9 18h6m-5 3h4M8 14a7 7 0 1 1 8 0l-1 3H9l-1-3",growth:"M3 21h18M5 17v-4m7 4V9m7 8V5M4 10l7-6 5 2 5-3"};
 return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
export function FoodZenoJourney({locale,capabilities}:{locale:Locale;capabilities:readonly string[]}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale;
 const has=(...keys:string[])=>keys.some(k=>capabilities.includes(k));
 const audience:{icon:Icon;title:string;desc:string;path:string;show:boolean}[]=[
 {icon:"shop",title:t("Food brands & retailers","खाद्य ब्रांड और रिटेलर"),desc:t("Find ingredients, products and partners for your next product range.","अपनी अगली उत्पाद श्रेणी के लिए सामग्री, उत्पाद और साझेदार खोजें।"),path:has("ingredient_rfq")?"/ingredients":"/shop",show:has("ingredient_rfq","b2c","d2c")},
 {icon:"factory",title:t("Manufacturers","निर्माता"),desc:t("Manage manufacturing projects and connect with potential customers.","निर्माण परियोजनाएँ प्रबंधित करें और संभावित ग्राहकों से जुड़ें।"),path:"/account",show:has("contract","private_label")},
 {icon:"idea",title:t("Startups & entrepreneurs","स्टार्टअप और उद्यमी"),desc:t("Turn a food idea into a product plan, estimate costs and explore packaging.","खाद्य विचार की योजना बनाएँ, लागत निकालें और पैकेजिंग देखें।"),path:has("private_label")?"/label-studio":"/learn",show:true},
 {icon:"source",title:t("Farmers & suppliers","किसान और आपूर्तिकर्ता"),desc:t("Explore sourcing opportunities and manage business listings.","सोर्सिंग अवसर देखें और व्यावसायिक लिस्टिंग प्रबंधित करें।"),path:"/account",show:has("agriculture","trade","ingredient_rfq")},
 {icon:"people",title:t("Food buyers","खाद्य खरीदार"),desc:t("Discover food products and review seller terms before buying.","खाद्य उत्पाद देखें और खरीद से पहले विक्रेता की शर्तें जाँचें।"),path:"/shop",show:has("b2c","d2c")}
 ];
 const steps=[
 {icon:"source" as const,title:t("Discover","खोजें"),desc:t("Choose what you need — ingredients, food products or business services.","अपनी ज़रूरत चुनें — सामग्री, खाद्य उत्पाद या व्यावसायिक सेवाएँ।")},
 {icon:"people" as const,title:t("Connect","जुड़ें"),desc:t("Review available offers and contact the right business through your workspace.","ऑफर देखें और अपने कार्यक्षेत्र से सही व्यवसाय से जुड़ें।")},
 {icon:"growth" as const,title:t("Create & grow","बनाएँ और बढ़ाएँ"),desc:t("Plan your next product, track your requests and manage your business.","अगले उत्पाद की योजना बनाएँ, अनुरोध ट्रैक करें और व्यवसाय प्रबंधित करें।")}
 ];
 return <>
 <section className="home-section purpose-audience" aria-labelledby="audience-title"><div className="purpose-heading"><div><p className="editorial-kicker">{t("BUILT FOR YOU","आपके लिए")}</p><h2 id="audience-title">{t("Who is FoodZeno for?","FoodZeno किसके लिए है?")}</h2></div><p>{t("Find the right starting point for your role in the food industry.","खाद्य उद्योग में अपनी भूमिका के लिए सही शुरुआत चुनें।")}</p></div>
 <div className="purpose-audience-grid">{audience.filter(a=>a.show).map(a=><Link key={a.title} href={root+a.path} className="purpose-audience-card"><span className="purpose-icon"><JourneyIcon name={a.icon}/></span><div><h3>{a.title}</h3><p>{a.desc}</p></div><span aria-hidden="true">↗</span></Link>)}</div></section>
 <section className="home-section purpose-steps" id="how-it-works" aria-labelledby="journey-title"><div className="purpose-heading"><div><p className="editorial-kicker">{t("YOUR BUSINESS JOURNEY","आपकी व्यावसायिक यात्रा")}</p><h2 id="journey-title">{t("From idea to action.","विचार से काम तक।")}</h2></div><p>{t("Three simple steps to get started with FoodZeno.","FoodZeno शुरू करने के तीन सरल कदम।")}</p></div>
 <ol className="purpose-step-grid">{steps.map((s,i)=><li key={s.title}><span className="purpose-step-number">0{i+1}</span><span className="purpose-icon"><JourneyIcon name={s.icon}/></span><h3>{s.title}</h3><p>{s.desc}</p></li>)}</ol><Link href={root+"/account"} className="editorial-primary">{t("Get started","शुरू करें")} ↗</Link></section>
 </>;
}
export function FoodZenoResources({locale}:{locale:Locale}){
 const t=(en:string,hi:string)=>locale==="hi"?hi:en,root="/"+locale;
 return <section className="home-section purpose-resources" aria-labelledby="resource-title"><div className="purpose-heading"><div><p className="editorial-kicker">{t("LEARN & PLAN","सीखें और योजना बनाएँ")}</p><h2 id="resource-title">{t("Resources for your next move.","आपके अगले कदम के लिए संसाधन।")}</h2></div><Link href={root+"/learn"} className="editorial-secondary">{t("Explore knowledge centre","ज्ञान केंद्र देखें")} ↗</Link></div><div className="purpose-resource-grid">
 <article><IndustryVisual name="manufacturing" locale={locale}/><div><h3>{t("From recipe to pilot production","रेसिपी से पायलट उत्पादन तक")}</h3><p>{t("Learn how to plan ingredients, yield, quality and a controlled launch.","सामग्री, उपज, गुणवत्ता और लॉन्च की योजना सीखें।")}</p><Link href={root+"/learn"} className="editorial-secondary">{t("Read practical guides","व्यावहारिक गाइड पढ़ें")} ↗</Link></div></article>
 <article><span className="purpose-resource-icon"><JourneyIcon name="growth"/></span><div><h3>{t("Know your production costs","उत्पादन लागत जानें")}</h3><p>{t("Estimate processing cost and test your business assumptions before investing.","निवेश से पहले प्रसंस्करण लागत और व्यावसायिक अनुमान जाँचें।")}</p><Link href={root+"/processing-cost"} className="editorial-secondary">{t("Open calculators","कैलकुलेटर खोलें")} ↗</Link></div></article>
 </div></section>;
}
