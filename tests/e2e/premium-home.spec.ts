import {expect,test} from "@playwright/test";
test("premium homepage uses a compact header, scrollable solutions and one process timeline",async({page})=>{
 await page.setViewportSize({width:360,height:780});
 await page.goto("/en");
 const header=page.locator("header.fz-compact-header");
 await expect(page.getByRole("button",{name:"Menu",exact:true})).toBeEnabled();
 await expect(header).toBeVisible();
 await expect.poll(async()=>Math.ceil((await header.boundingBox())?.height??999)).toBeLessThanOrEqual(72);
 await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
 await expect(page.locator("#how-it-works")).toHaveCount(1);
 const carousel=page.locator(".fz-solution-grid");
 await expect(carousel).toHaveCSS("scroll-snap-type","x mandatory");
 await expect(carousel.locator(".fz-solution-card")).toHaveCount(8);
 await expect(page.locator(".fz-hero-journeys a")).toHaveCount(4);
 expect(await carousel.evaluate(el=>el.scrollWidth>el.clientWidth)).toBeTruthy();
 await expect(page.locator(".fz-mobile-actions")).toHaveCount(0);
 await expect(page.locator(".fz-next-hero")).toBeVisible();
 await expect(page.locator(".fz-next-hero").getByRole("link",{name:/Get.*quote/i})).toHaveCount(0);
 const menu=page.getByRole("button",{name:"Menu",exact:true});
 await menu.click();
 const navigation=page.getByRole("navigation",{name:"Primary navigation"});
 await expect(navigation).toBeVisible();
 for(const path of ["/shop","/harvest","/ingredients","/catalog","/manufacturers","/label-studio","/services?kind=laboratory","/services?kind=packaging","/quote","/learn","/processing-cost"]){
  await expect(navigation.locator(`a[href="/en${path}"]`)).toBeVisible();
 }
 await expect(page.locator("#site-content")).toHaveAttribute("inert","");
 await page.keyboard.press("Escape");
 await expect(menu).toHaveAttribute("aria-expanded","false");
 await expect(menu).toBeFocused();
 await expect(page.locator("#site-content")).not.toHaveAttribute("inert","");
 await page.locator("#bulk-inquiry").getByRole("link",{name:"Find suppliers"}).click();
 await expect(page).toHaveURL(/\/en\/quote$/);
 await expect(page.locator("#quote-type")).toBeVisible();
});
test("commercial login redirects retain only valid selected listing or maker",async({request})=>{
 const id="a04f003e-70ea-4cad-ab67-27413a342111";
 for(const path of ["/en/account/rfqs?listing="+id,"/hi/account/manufacturing?maker="+id,"/hi/account/manufacturing?maker="+id+"&kind=private_label","/en/account/services?offer="+id,"/hi/account/sourcing?offer="+id]){
  const res=await request.get(path,{maxRedirects:0});expect(res.status()).toBe(307);
  const location=new URL(res.headers().location,"http://localhost");
  expect(location.searchParams.get("next")).toBe(path);
 }
 const invalid=await request.get("/en/account/rfqs?listing=invalid",{maxRedirects:0});
 expect(invalid.headers().location).toBe("/en/auth/login");
});

test("private label artwork has a local fallback when the image service fails",async({page,request})=>{
 const local=await request.get("/visuals/private-label-fallback.svg");expect(local.ok()).toBeTruthy();expect(local.headers()["content-type"]).toContain("image/svg+xml");
 await page.route("**/_next/image?*",async route=>{if(route.request().url().includes("12024976"))await route.abort();else await route.continue();});
 await page.goto("/en");const card=page.locator('.fz-solution-card[href="/en/label-studio"]');await card.scrollIntoViewIfNeeded();const img=card.locator("img");await expect(img).toHaveAttribute("src","/visuals/private-label-fallback.svg");await expect.poll(()=>img.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
