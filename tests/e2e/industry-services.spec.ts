import {expect,test} from "@playwright/test";
test("lab and packaging discovery and service account guard",async({page,request})=>{
 await page.goto("/en/services?kind=laboratory");await expect(page.getByRole("heading",{name:"Laboratory testing",exact:true,level:1})).toBeVisible();
 await page.goto("/hi/services?kind=packaging");await expect(page.getByRole("heading",{name:"पैकेजिंग",exact:true,level:1})).toBeVisible();
 for(const locale of ["en","hi"]){const response=await request.get(`/${locale}/account/services`,{maxRedirects:0});expect(response.status()).toBe(307);expect(response.headers().location).toBe(`/${locale}/auth/login`);}
});
