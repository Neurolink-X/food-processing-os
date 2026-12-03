import {expect,test} from "@playwright/test";
test("organisation audit workspace rejects unauthenticated access",async({request})=>{
 const org="11111111-1111-4111-8111-111111111111";
 for(const locale of ["en","hi"]){
 const response=await request.get(`/${locale}/account/audit/${org}`,{maxRedirects:0});
 expect(response.status()).toBe(307);expect(response.headers().location).toBe(`/${locale}/auth/login`);
 }
});
