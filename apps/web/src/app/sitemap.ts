import type { MetadataRoute } from "next";
import {siteOrigin} from "../lib/site-origin";
export default function sitemap():MetadataRoute.Sitemap {
  const origin=siteOrigin();
  if(!origin)return [];
  return ["","/learn"].flatMap(path=>["en","hi"].map(locale=>({url:origin+"/"+locale+path,alternates:{languages:{en:origin+"/en"+path,hi:origin+"/hi"+path}}})));
}

