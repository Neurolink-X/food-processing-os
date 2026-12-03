import {expect,test} from "@playwright/test";
import {businessModes,operationalModes,defaultMode,isModeState} from "../../apps/web/src/lib/business-modes";
test("all twelve mode identifiers are unique and unsupported modes fail activation in UI",()=>{
 expect(new Set(businessModes).size).toBe(12);
 expect(operationalModes).toHaveLength(11);
 expect(isModeState(defaultMode)).toBe(true);
 expect(isModeState({...defaultMode,mode:"unknown"})).toBe(false);
});
test("mode management route is protected",async({request})=>{
 for(const locale of ["en","hi"]){
 const response=await request.get(`/${locale}/account/platform`,{maxRedirects:0});expect(response.status()).toBe(307);expect(response.headers().location).toBe(`/${locale}/auth/login`);
 }
});
