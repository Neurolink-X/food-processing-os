import {expect,test} from "@playwright/test";
test("private dashboards redirect unauthenticated requests",async({request})=>{
 for(const path of ["/en/account/dashboard/a04f003e-70ea-4cad-ab67-27413a342111","/hi/account/control"]){
  const r=await request.get(path,{maxRedirects:0});
  expect(r.status()).toBe(307);
  expect(r.headers().location).toBe("/"+path.split("/")[1]+"/auth/login");
 }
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

