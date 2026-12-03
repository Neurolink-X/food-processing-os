import {test,expect} from "@playwright/test";
test("liveness and readiness use distinct, minimal contracts",async({request})=>{
 const alive=await request.get("/api/health");
 expect(alive.status()).toBe(200);expect(await alive.json()).toEqual({status:"ok"});
 const ready=await request.get("/api/ready");
 expect([200,503]).toContain(ready.status());
 expect(await ready.json()).toEqual({status:ready.status()===200?"ready":"unavailable"});
 expect(ready.headers()["cache-control"]).toContain("no-store");
 if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||!process.env.FOOD_OS_SITE_URL)expect(ready.status()).toBe(503);
});
