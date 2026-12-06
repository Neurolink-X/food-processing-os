
import {test,expect} from "@playwright/test";
const routes=["/en","/hi","/en/learn","/hi/learn","/en/catalog","/hi/ingredients","/en/auth/login","/hi/auth/login","/en/processing-cost","/hi/label-studio","/en/shop","/en/harvest","/en/manufacturers","/en/services?kind=laboratory","/en/services?kind=packaging","/en/quote","/en/auth/signup","/hi/auth/forgot"];
test("shared responsive shell fits representative phone, tablet and desktop widths",async({page})=>{
 test.setTimeout(180000);
 for(const width of [320,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  for(const route of routes){
   const response=await page.goto(route);
   expect(response?.ok(),route).toBeTruthy();
   await expect(page.getByRole("banner")).toBeVisible();
   await expect(page.getByRole("contentinfo")).toBeVisible();
   const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
   expect(dimensions.scroll,route+" at "+width).toBeLessThanOrEqual(dimensions.viewport+1);
  }
 }
});
test("compact menu can be opened, keyboard-dismissed and used for navigation",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/en");
 const menu=page.getByRole("button",{name:"Menu"});
 await expect(menu).toHaveAttribute("aria-expanded","false");
 await menu.click();
 await expect(page.getByRole("navigation",{name:"Primary navigation"})).toBeVisible();
 await page.getByRole("navigation",{name:"Primary navigation"}).getByRole("link",{name:"Knowledge",exact:true}).focus();
 await page.keyboard.press("Escape");
 await expect(menu).toBeFocused();
 await menu.click();
 await page.getByRole("navigation",{name:"Primary navigation"}).getByRole("link",{name:"Knowledge",exact:true}).click();
 await expect(page).toHaveURL(/\/en\/learn$/);
 await expect(menu).toHaveAttribute("aria-expanded","false");
});
