import type { MetadataRoute } from "next";
export default function manifest():MetadataRoute.Manifest {
  return {id:"/",name:"FoodZeno",short_name:"FoodZeno",description:"Food industry platform for sourcing, manufacturing and commerce",start_url:"/en",scope:"/",display:"standalone",background_color:"#f6f8f3",theme_color:"#103d30",icons:[
    {src:"/pwa-icon/192-v2.png",sizes:"192x192",type:"image/png",purpose:"any"},
    {src:"/pwa-icon/512-v2.png",sizes:"512x512",type:"image/png",purpose:"any"},
    {src:"/pwa-icon/512-maskable-v2.png",sizes:"512x512",type:"image/png",purpose:"maskable"}
  ]};
}

