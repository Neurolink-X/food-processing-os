
import {test,expect} from "@playwright/test";
test("procurement controls require an authenticated session",async({request})=>{
 const response=await request.get("/en/account/procurement/a04f003e-70ea-4cad-ab67-27413a342111",{maxRedirects:0});
 expect(response.status()).toBe(307);
 expect(response.headers().location).toBe("/en/auth/login");
});
