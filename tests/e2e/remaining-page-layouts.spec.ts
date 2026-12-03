import {test,expect} from "@playwright/test";
test("account access layouts support login, registration and recovery",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 for(const flow of ["login","signup","forgot"]){
  await page.goto("/en/auth/"+flow);
  await expect(page.locator(".auth-panel h1")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }
});
test("harvest search retains crop query",async({page})=>{
 await page.goto("/en/harvest");
 await page.getByRole("searchbox").fill("millet");
 await page.locator("main form button[type=submit]").click();
 expect(new URL(page.url()).searchParams.get("q")).toBe("millet");
 await expect(page.getByRole("heading",{name:"Crop availability"})).toBeVisible();
});
