import {expect,test} from "@playwright/test";

for(const locale of ["en","hi"] as const){
 test("homepage links and section anchors resolve in "+locale,async({page,request})=>{
  test.setTimeout(90000);
  const root="/"+locale;
  await page.goto(root);
  const menu=page.getByRole("button",{name:locale==="en"?"Menu":"मेनू",exact:true});
  await menu.click();
  const links=await page.locator("header a[href], main a[href], footer a[href]").evaluateAll(nodes=>Array.from(new Set(nodes.map(n=>n.getAttribute("href")??""))));
  for(const href of links.filter(h=>h.startsWith("#")&&h.length>1))expect(await page.evaluate(id=>Boolean(document.getElementById(id)),href.slice(1)),href).toBe(true);
  const local=links.filter(h=>h===root||h.startsWith(root+"/"));
  expect(local.length).toBeGreaterThan(5);
  for(const href of local){
   const response=await request.get(href,{maxRedirects:0});
   if(href.startsWith(root+"/account")){expect([200,307,303],href).toContain(response.status());if(response.status()!==200)expect(response.headers().location,href).toContain(root+"/auth/login");}
   else expect(response.ok(),href).toBeTruthy();
  }
  await expect(page.locator(".hero-visual a,.section-visual a")).toHaveCount(0);
 });
}

test("bulk inquiry connects to ingredient results and retains the query across language changes",async({page})=>{
 await page.goto("/en");
 const inquiry=page.locator("#bulk-inquiry");
 await expect(inquiry).toBeVisible();
 await inquiry.getByRole("searchbox").fill("mango pulp");
 await inquiry.getByRole("button",{name:"Find bulk offers"}).click();
 await expect(page).toHaveURL(/\/en\/ingredients\?q=mango\+pulp/);
 await expect(page.getByRole("main").getByRole("searchbox")).toHaveValue("mango pulp");
 const menu=page.getByRole("button",{name:"Menu",exact:true});await menu.click();
 await page.getByRole("navigation",{name:"Primary navigation"}).getByRole("link",{name:"हिन्दी",exact:true}).click();
 await expect(page).toHaveURL(/\/hi\/ingredients\?q=mango\+pulp/);
 await expect(page.getByRole("main").getByRole("searchbox")).toHaveValue("mango pulp");
});

test("service menu indicates the selected directory",async({page})=>{
 await page.goto("/en/services?kind=packaging");
 await page.getByRole("button",{name:"Menu",exact:true}).click();
 const links=page.getByRole("navigation",{name:"Primary navigation"});
 await expect(links.locator('a[href="/en/services?kind=packaging"]:not([hreflang])')).toHaveAttribute("aria-current","page");
 await expect(links.locator('a[href="/en/services?kind=laboratory"]:not([hreflang])')).not.toHaveAttribute("aria-current","page");
});

test("public health, manifest and app icon endpoints respond",async({request})=>{
 const health=await request.get("/api/health");expect(health.ok()).toBeTruthy();expect(await health.json()).toEqual({status:"ok"});
 const manifest=await request.get("/manifest.webmanifest");expect(manifest.ok()).toBeTruthy();expect((await manifest.json()).name).toBe("FoodZeno");
 for(const size of [192,512]){const response=await request.get("/pwa-icon/"+size);expect(response.ok()).toBeTruthy();expect(response.headers()["content-type"]).toContain("image/png");expect((await response.body()).length).toBeGreaterThan(100);}
});
