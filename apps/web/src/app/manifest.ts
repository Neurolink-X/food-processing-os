import type { MetadataRoute } from "next";
export default function manifest():MetadataRoute.Manifest {
  return {id:"/",name:"Aurevia Foods",short_name:"Aurevia",description:"Food sourcing, procurement and manufacturing",start_url:"/en",scope:"/",display:"standalone",background_color:"#f6f8f3",theme_color:"#103d30",icons:[
    {src:"/pwa-icon/192",sizes:"192x192",type:"image/png",purpose:"any"},
    {src:"/pwa-icon/512",sizes:"512x512",type:"image/png",purpose:"any"},
    {src:"/pwa-icon/512",sizes:"512x512",type:"image/png",purpose:"maskable"}
  ]};
}

