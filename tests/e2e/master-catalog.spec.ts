import {expect,test} from "@playwright/test";
test("canonical catalogue is discoverable in English and Hindi; admin is protected",async({page,request})=>{
 await page.goto("/en");
  const menu=page.getByRole("button",{name:"Menu",exact:true});
  if(await menu.isVisible())await menu.click();await page.getByRole("link",{name:"Master ingredient catalogue",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Master ingredient catalogue"})).toBeVisible();
 await page.getByRole("searchbox").fill("fruit");await page.getByRole("button",{name:"Search",exact:true}).click();
 await expect(page).toHaveURL(/q=fruit/);
 await page.goto("/hi/catalog");await expect(page.getByRole("heading",{name:"मानक खाद्य सामग्री सूची"})).toBeVisible();
 const response=await request.get("/en/account/master-catalog",{maxRedirects:0});expect(response.status()).toBe(307);expect(response.headers().location).toBe("/en/auth/login");
});
