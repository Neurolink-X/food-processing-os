import {ImageResponse} from "next/og";
import {createElement as h} from "react";
import {brandMarkPaths} from "../../../components/brand-mark";

const variants:Record<string,{size:number;maskable?:boolean}>={
 "192":{size:192},
 "512":{size:512},
 "192-v2.png":{size:192},
 "512-v2.png":{size:512},
 "512-maskable-v2.png":{size:512,maskable:true},
 "180-v2.png":{size:180},
 "48-v2.png":{size:48}
};
export function generateStaticParams(){return Object.keys(variants).map(size=>({size}));}
export const dynamic="force-static";

export async function GET(_request:Request,{params}:{params:Promise<{size:string}>}){
 const {size}=await params;
 if(!Object.hasOwn(variants,size))return new Response(null,{status:404});
 const {size:n,maskable}=variants[size];
 // Full-bleed brand background. The maskable artwork stays within the central safe circle.
 const viewBox=maskable?"0 0 48 48":"7 3 38 38";
 const artwork=h("svg",{width:n,height:n,viewBox,fill:"none"},
  h("rect",{x:0,y:0,width:48,height:48,fill:"#103d30"}),
  h("path",{d:brandMarkPaths.letter,fill:"#dcf9a4"}),
  h("path",{d:brandMarkPaths.leaf,fill:"#8dd56a"})
 );
 return new ImageResponse(h("div",{style:{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center",background:"#103d30"}},artwork),{
  width:n,height:n,headers:{"Cache-Control":size.endsWith("-v2.png")?"public, max-age=31536000, immutable":"public, max-age=300"}
 });
}
