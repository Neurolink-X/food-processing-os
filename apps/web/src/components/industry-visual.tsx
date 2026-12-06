import "server-only";
import {IndustryPhoto} from "./industry-photo";
export type IndustryVisualName="hero"|"shop"|"sourcing"|"manufacturing"|"laboratory"|"farm"|"packaging"|"label"|"knowledge";
const photos:Record<IndustryVisualName,{id:number;en:string;hi:string}>={
 hero:{id:9160996,en:"Hands mixing herbs and food ingredients in a wooden bowl",hi:"लकड़ी के बर्तन में जड़ी-बूटियाँ और खाद्य सामग्री मिलाते हाथ"},
 shop:{id:36798186,en:"Assorted preserved food products in glass jars",hi:"काँच के जार में विभिन्न संरक्षित खाद्य उत्पाद"},
 sourcing:{id:36884865,en:"Assorted grains, lentils and spices in metal bowls",hi:"धातु के बर्तनों में अनाज, दाल और मसाले"},
 manufacturing:{id:32936318,en:"Food production workers operating stainless steel dairy vats",hi:"स्टील के उपकरणों में खाद्य उत्पादन करते कर्मचारी"},
 laboratory:{id:8940462,en:"Gloved laboratory worker examining samples in petri dishes",hi:"प्रयोगशाला में नमूनों की जाँच"},
 farm:{id:9798979,en:"Harvested sweet potatoes being collected into a farm crate",hi:"खेत में शकरकंद की कटाई और संग्रह"},
 packaging:{id:2601015,en:"Food wrapped in kraft paper and arranged in wooden crates",hi:"क्राफ्ट पेपर में पैक खाद्य उत्पाद"},
 label:{id:12024976,en:"Two blank stand-up packaging pouches on a light background",hi:"हल्की पृष्ठभूमि पर दो सादे पैकेजिंग पाउच"},
 knowledge:{id:3847705,en:"Open cookbook beside jars of spices",hi:"मसालों के जार के पास खुली रेसिपी पुस्तक"}
};
export function hasIndustryVisual(name:IndustryVisualName){return Boolean(photos[name]);}
export function IndustryVisual({name,locale,hero=false}:{name:IndustryVisualName;locale:"en"|"hi";hero?:boolean}){
 const p=photos[name];
 const src="https://images.pexels.com/photos/"+p.id+"/pexels-photo-"+p.id+".jpeg?auto=compress&cs=tinysrgb&w="+(hero?1280:900);
 return <figure className={hero?"hero-visual editorial-visual":"section-visual"}>
  <IndustryPhoto key={src} src={src} hero={hero} fallbackSrc={name==="label"?"/visuals/private-label-fallback.svg":undefined} alt={(locale==="hi"?"सांकेतिक दृश्य: ":"Illustrative scene: ")+(locale==="hi"?p.hi:p.en)}/>
 </figure>;
}
