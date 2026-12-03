import {expect,test} from "@playwright/test";
test("private research workspace requires authentication",async({request})=>{
 for(const locale of ["en","hi"]){
 const response=await request.get(`/${locale}/account/research`,{maxRedirects:0});
 expect(response.status()).toBe(307);expect(response.headers().location).toBe(`/${locale}/auth/login`);
 }
});
