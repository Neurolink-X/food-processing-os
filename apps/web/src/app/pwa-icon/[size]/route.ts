import {ImageResponse} from "next/og";
import {createElement as h} from "react";
import {BrandMark} from "../../../components/brand-mark";
export async function GET(_request:Request,{params}:{params:Promise<{size:string}>}){
 const {size}=await params;
 if(size!=="192"&&size!=="512")return new Response(null,{status:404});
 const n=Number(size);
 return new ImageResponse(h("div",{style:{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center",background:"#103d30"}},h("div",{style:{display:"flex",width:n*.66,height:n*.66}},h(BrandMark,{size:Math.round(n*.66)}))),{width:n,height:n,headers:{"Cache-Control":"public, max-age=86400"}});
}
