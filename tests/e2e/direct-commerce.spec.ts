import {test,expect} from "@playwright/test";
test("consumer storefront responds at mobile, tablet and desktop widths",async({page})=>{
 for(const width of [320,768,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto("/en/shop");
  await expect(page.getByRole("heading",{name:"Food shop",exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 }
});
test("direct checkout and admin control require sign-in",async({request})=>{
 for(const path of ["/en/account/direct","/en/account/control"]){
  const result=await request.get(path,{maxRedirects:0});expect(result.status()).toBe(307);expect(result.headers().location).toContain("/en/auth/login");
 }
});
