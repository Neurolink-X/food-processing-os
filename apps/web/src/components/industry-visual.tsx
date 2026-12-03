import "server-only";
import {existsSync} from "node:fs";
import {join} from "node:path";
import Image from "next/image";
type Name="hero"|"shop"|"sourcing"|"manufacturing"|"laboratory";
const imagePath=(name:Name)=>"/visuals/realistic/"+name+".webp";
const photos:Partial<Record<Name,{id:string;credit:string;source:string}>>={
 hero:{id:"photo-1760445530338-d5cb6c5b2e74",credit:"Ahmet Koç",source:"https://unsplash.com/photos/ewXGkFeh2FI"},
 shop:{id:"photo-1760445530338-d5cb6c5b2e74",credit:"Ahmet Koç",source:"https://unsplash.com/photos/ewXGkFeh2FI"},
 manufacturing:{id:"photo-1774887810190-5de1cc9cb06e",credit:"Adrien Olichon",source:"https://unsplash.com/photos/_iB2Ou3hca4"},
};
const local=(name:Name)=>existsSync(join(process.cwd(),"public",imagePath(name)))||existsSync(join(process.cwd(),"apps/web/public",imagePath(name)));
export function hasIndustryVisual(name:Name){return local(name)||Boolean(photos[name]);}
export function IndustryVisual({name,locale,hero=false}:{name:Name;locale:"en"|"hi";hero?:boolean}){
 const isLocal=local(name),photo=photos[name];if(!isLocal&&!photo)return null;
 const src=isLocal?imagePath(name):"https://images.unsplash.com/"+photo!.id+"?auto=format&fit=crop&w="+(hero?1100:800)+"&q=72";
 return <figure className={hero?"hero-visual editorial-visual":"section-visual"}>
  <Image src={src} width={hero?1120:800} height={hero?630:450} sizes={hero?"(min-width: 768px) 46vw, 100vw":"(min-width: 1024px) 48vw, 100vw"} alt="" className={hero?"hero-photo":"section-photo"} unoptimized loading={hero?"eager":"lazy"} fetchPriority={hero?"high":"auto"} referrerPolicy="no-referrer"/>
  <figcaption className="visual-credit">{isLocal?<span title={locale==="hi"?"AI-निर्मित सांकेतिक दृश्य":"AI-generated illustrative scene"}>{locale==="hi"?"सांकेतिक दृश्य":"Illustration"}</span>:<a href={photo!.source} rel="noreferrer" aria-label={photo!.credit+" / Unsplash"} title={photo!.credit+" / Unsplash"}>{locale==="hi"?"सांकेतिक फोटो":"Illustrative photo"} ↗</a>}</figcaption>
 </figure>;
}
