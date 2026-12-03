import {mkdir} from "node:fs/promises";
import {expect,test} from "@playwright/test";
for(const width of [360,390,768,1024,1440,1920]){
 test("public marketplace layout at "+width+"px",async({page},testInfo)=>{
  await page.setViewportSize({width,height:900});
  for(const path of ["/en","/en/quote","/en/shop","/en/catalog","/en/ingredients","/en/manufacturers","/en/harvest","/en/services","/en/learn","/en/label-studio","/en/auth/login","/en/auth/signup","/en/auth/forgot"]){
   await page.goto(path);
   await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
   await expect(page.getByRole("heading",{level:1})).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   if((width===390||width===1440)&&testInfo.project.name==="desktop"){
    const name=path.replaceAll("/","-")+"-"+width+".png";
    await mkdir("audit-evidence",{recursive:true});
    const screenshotPath="audit-evidence/"+name;
    await page.screenshot({path:screenshotPath,fullPage:true,animations:"disabled"});
    await testInfo.attach(name,{path:screenshotPath,contentType:"image/png"});
   }
  }
 });
}
test("intent menu opens, supports keyboard dismissal and avoids duplicate catalogue search",async({page})=>{
 await page.goto("/en/ingredients");
 await expect(page.getByRole("searchbox")).toHaveCount(1);
 const menu=page.getByRole("button",{name:"Menu",exact:true});
 await menu.click();await expect(page.getByRole("navigation",{name:"Primary navigation"})).toBeVisible();await expect(menu).toHaveAttribute("aria-expanded","true");
 await page.keyboard.press("Escape");await expect(menu).toHaveAttribute("aria-expanded","false");
 await expect(menu).toBeFocused();
 await page.goto("/en/catalog");await expect(page.getByRole("searchbox")).toHaveCount(1);
});
