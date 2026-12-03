import {expect,test} from "@playwright/test";
test("manufacturer directory is bilingual and project workspace requires authentication",async({page,request})=>{
 await page.goto("/en");
  const menu=page.getByRole("button",{name:"Menu",exact:true});
  if(await menu.isVisible())await menu.click();
 await page.getByRole("link",{name:"Manufacturer directory",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Manufacturer directory"})).toBeVisible();
 await page.goto("/hi/manufacturers");
 await expect(page.getByRole("heading",{name:"निर्माता सूची"})).toBeVisible();
 for(const locale of ["en","hi"]){
 const response=await request.get(`/${locale}/account/manufacturing`,{maxRedirects:0});expect(response.status()).toBe(307);expect(response.headers().location).toBe(`/${locale}/auth/login`);
 }
});
