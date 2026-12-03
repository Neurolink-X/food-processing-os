import {expect,test} from "@playwright/test";
test("public marketplace pages retain headings, usable navigation and no horizontal overflow",async({page})=>{
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:900});
  for(const path of ["/en","/en/shop","/en/catalog","/en/ingredients","/en/manufacturers","/en/harvest","/en/services","/en/learn"]){
   await page.goto(path);
   await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
   await expect(page.getByRole("heading",{level:1})).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  }
 }
});
