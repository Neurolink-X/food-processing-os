import { ImageResponse } from "next/og";
import { createElement } from "react";
export async function GET(_request:Request,{params}:{params:Promise<{size:string}>}) {
  const {size}=await params;
  if(size!=="192"&&size!=="512")return new Response(null,{status:404});
  const n=Number(size);
  return new ImageResponse(createElement("div",{style:{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center",background:"#214d32",color:"#ffffff",fontSize:Math.round(n*0.23),fontWeight:700}},"FO"),{width:n,height:n,headers:{"Cache-Control":"public, max-age=86400"}});
}

