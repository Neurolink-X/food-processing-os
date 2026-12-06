"use client";
import {useState} from "react";
import Image from "next/image";
export function IndustryPhoto({src,alt,hero=false,fallbackSrc="/visuals/foodzeno-fallback.svg"}:{src:string;alt:string;hero?:boolean;fallbackSrc?:string}){
 const [failed,setFailed]=useState(false);
 return <Image src={failed?fallbackSrc:src} alt={failed?"":alt} width={hero?1120:800} height={hero?630:450}
  sizes={hero?"(min-width: 768px) 46vw, 100vw":"(min-width: 1024px) 40vw, (min-width: 768px) 50vw, 100vw"}
  className={hero?"hero-photo":"section-photo"} unoptimized={failed} loading={hero?"eager":"lazy"} fetchPriority={hero?"high":"auto"} onError={failed?undefined:()=>setFailed(true)}/>;
}
