export function authConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const siteValue = process.env.FOOD_OS_SITE_URL;
  if (!url || !key || !siteValue) return null;

  try {
    const site = new URL(siteValue);
    if (!["http:", "https:"].includes(site.protocol) || site.origin !== site.href.replace(/\/$/, "")) {
      return null;
    }
    return { url, key, site: site.origin, secureCookies: site.protocol === "https:" };
  } catch {
    return null;
  }
}
