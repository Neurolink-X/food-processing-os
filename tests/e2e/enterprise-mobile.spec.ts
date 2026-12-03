import {expect,test} from "@playwright/test";
test("private dashboards redirect unauthenticated requests",async({page,request})=>{
 await page.goto("/en/account/dashboard/a04f003e-70ea-4cad-ab67-27413a342111");
 await expect(page).toHaveURL("http://127.0.0.1:3100/en/auth/login");
 const r=await request.get("/hi/account/control",{maxRedirects:0});
 expect(r.status()).toBe(307);
 expect(r.headers().location).toBe("/hi/auth/login");
});
test("manifest and icons are served",async({request})=>{
 const r=await request.get("/manifest.webmanifest");expect(r.ok()).toBeTruthy();
 const m=await r.json();expect(m.display).toBe("standalone");
 for(const icon of m.icons){const image=await request.get(icon.src);expect(image.ok()).toBeTruthy();expect(image.headers()["content-type"]).toContain("image/png");}
 const sw=await request.get("/sw.js");expect(sw.ok()).toBeTruthy();expect(await sw.text()).toContain('req.method!=="GET"');
});
test("educational content is localized and robots protects account paths",async({page,request})=>{
 await page.goto("/hi/learn");await expect(page.getByRole("heading",{level:1})).toHaveText("खाद्य प्रसंस्करण: व्यावहारिक शुरुआत");
 const robots=await request.get("/robots.txt");expect(robots.ok()).toBeTruthy();expect(await robots.text()).toContain("Disallow: /en/account");
});


test("public content has keyboard navigation and fits the viewport",async({page})=>{
 await page.goto("/en/learn");
 await expect(page.locator("html")).toHaveAttribute("lang","en");
 await expect(page.getByRole("main")).toHaveCount(1);
 await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
 await page.keyboard.press("Tab");
 await expect(page.locator(":focus")).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();
});
test("offline navigation cannot claim transaction success",async({page,context})=>{
 await page.goto("/en");
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
 await context.setOffline(true);
 try {
  await expect(page.getByRole("status").filter({hasText:"You are offline"})).toBeVisible();
  await page.goto("/en/account/checkout");
  await expect(page.getByRole("heading",{name:"Connection unavailable / इंटरनेट उपलब्ध नहीं है"})).toBeVisible();
  await expect(page.getByRole("main")).toContainText("not confirmed offline");
 } finally {await context.setOffline(false);}
});

test("footer install prompt hides after confirmed installation and allows a new prompt",async({page})=>{
 await page.goto("/en");
 const footer=page.getByRole("contentinfo");
 await expect(footer).toBeVisible();
 await expect(footer.locator("[data-install-ready]")).toHaveAttribute("data-install-ready","true");
 await page.evaluate(()=>{const event=new Event("beforeinstallprompt",{cancelable:true});Object.defineProperties(event,{prompt:{value:async()=>{}},userChoice:{value:Promise.resolve({outcome:"accepted",platform:"web"})}});window.dispatchEvent(event);});
 await expect(footer.getByRole("button",{name:"Install app",exact:true})).toBeVisible();
 await footer.getByRole("button",{name:"Install app",exact:true}).click();
 await page.evaluate(()=>window.dispatchEvent(new Event("appinstalled")));
 await expect(footer.getByRole("region",{name:"App installation"})).toHaveCount(0);
 await page.evaluate(()=>{const event=new Event("beforeinstallprompt",{cancelable:true});Object.defineProperties(event,{prompt:{value:async()=>{}},userChoice:{value:Promise.resolve({outcome:"dismissed",platform:"web"})}});window.dispatchEvent(event);});
 await expect(footer.getByRole("button",{name:"Install app",exact:true})).toBeVisible();
});
