import {test,expect} from "@playwright/test";
import {execFileSync} from "node:child_process";
test("repository route inventory is reproducible",async({},testInfo)=>{
 test.skip(testInfo.project.name!=="desktop","Static source inventory only needs one project.");
 const output=execFileSync(process.execPath,["scripts/route-inventory.mjs"],{encoding:"utf8"});
 const inventory=JSON.parse(output);
 expect(inventory.count).toBeGreaterThan(0);
 expect(inventory.componentFiles).toBeGreaterThan(0);
 console.log("ROUTE_AUDIT "+JSON.stringify(inventory));
 await testInfo.attach("route-inventory.json",{body:output,contentType:"application/json"});
});
