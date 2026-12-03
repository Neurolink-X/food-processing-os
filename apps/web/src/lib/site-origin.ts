export function siteOrigin():string|null {
  const configured=process.env.NEXT_PUBLIC_SITE_URL;
  if(!configured)return null;
  try {
    const url=new URL(configured);
    return url.protocol==="https:"&&!url.username&&!url.password&&url.pathname==="/"&&!url.search&&!url.hash?url.origin:null;
  } catch {return null;}
}

