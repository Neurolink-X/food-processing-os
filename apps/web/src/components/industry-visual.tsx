import "server-only";
import {existsSync} from "node:fs";
import {join} from "node:path";
import Image from "next/image";
type Name="hero"|"shop"|"sourcing"|"manufacturing"|"laboratory";
const imagePath=(name:Name)=>"/visuals/realistic/"+name+".webp";
export function hasIndustryVisual(name:Name){
 return existsSync(join(process.cwd(),"public",imagePath(name)))||existsSync(join(process.cwd(),"apps/web/public",imagePath(name)));
}
export function IndustryVisual({name,locale,hero=false}:{name:Name;locale:"en"|"hi";hero?:boolean}){
 if(!hasIndustryVisual(name))return null;
 return <figure className={hero?"hero-visual":"section-visual"}>
  <Image src={imagePath(name)} width={hero?1120:800} height={hero?630:450} sizes={hero?"(min-width: 1024px) 45vw, 100vw":"(min-width: 1024px) 70vw, 100vw"} alt="" className={hero?"hero-photo":"section-photo"} unoptimized loading={hero?"eager":"lazy"} fetchPriority={hero?"high":"auto"}/>
  <figcaption>{locale==="hi"?"AI-निर्मित सांकेतिक दृश्य; वास्तविक आपूर्तिकर्ता या सुविधा नहीं।":"AI-generated illustrative scene; not an actual supplier or facility."}</figcaption>
 </figure>;
}
