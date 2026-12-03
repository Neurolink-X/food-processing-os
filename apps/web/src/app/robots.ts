import type { MetadataRoute } from "next";
import {siteOrigin} from "../lib/site-origin";
export default function robots():MetadataRoute.Robots {
  const origin=siteOrigin();
  return {rules:{userAgent:"*",allow:"/",disallow:["/api/","/en/account","/hi/account","/en/auth","/hi/auth"]},...(origin?{sitemap:origin+"/sitemap.xml"}:{})};
}

