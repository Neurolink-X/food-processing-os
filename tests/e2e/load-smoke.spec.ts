import {test,expect} from "@playwright/test";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
test("bounded local concurrent HTTP smoke",async({},testInfo)=>{
 test.skip(testInfo.project.name!=="desktop","Run once per CI build");
 const {stdout}=await promisify(execFile)(process.execPath,["scripts/load-smoke.mjs"],{timeout:60000});
 const report=JSON.parse(stdout.trim());
 expect(report.failed).toBe(0);
 expect(report.requests).toBe(96);
 expect(report.p95Ms).toBeLessThanOrEqual(5000);
 console.log(stdout.trim());
});
