import {expect,test} from "@playwright/test";

test("FoodZeno manifest advertises versioned correctly sized launcher and adaptive PNG icons",async({request,page})=>{
 const res=await request.get("/manifest.webmanifest");
 expect(res.ok()).toBeTruthy();
 const manifest=await res.json();
 expect(manifest.id).toBe("/");
 expect(manifest.name).toBe("FoodZeno");
 expect(manifest.icons.map((icon:{src:string})=>icon.src)).toEqual(["/pwa-icon/192-v2.png","/pwa-icon/512-v2.png","/pwa-icon/512-maskable-v2.png"]);
 for(const [path,size] of [["192-v2.png",192],["512-v2.png",512],["512-maskable-v2.png",512],["180-v2.png",180],["48-v2.png",48]] as const){
  const image=await request.get("/pwa-icon/"+path);
  expect(image.ok(),path).toBeTruthy();
  expect(image.headers()["content-type"]).toContain("image/png");
  const bytes=await image.body();
  expect(bytes.subarray(0,8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(bytes.readUInt32BE(16)).toBe(size);
  expect(bytes.readUInt32BE(20)).toBe(size);
 }
 await page.goto("/en");
 await expect(page.locator('link[rel="apple-touch-icon"][href="/pwa-icon/180-v2.png"]')).toHaveCount(1);
 await expect(page.locator('link[rel="icon"][href="/pwa-icon/48-v2.png"]')).toHaveCount(1);
});

test("compact mobile homepage preserves complete service content without oversized cards",async({page})=>{
 for(const locale of ["en","hi"]){
  for(const width of [320,360,390,768,1440]){
   await page.setViewportSize({width,height:850});
   await page.goto("/"+locale);
   await expect(page.locator(".fz-solution-card")).toHaveCount(8);
   await expect(page.locator(".fz-hero-journeys a")).toHaveCount(4);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   if(width<=390){
    const cards=page.locator(".fz-solution-card");
    for(const card of await cards.all()){
     const rect=await card.boundingBox();
     expect(rect?.height??999).toBeLessThanOrEqual(250);
     expect(rect?.width??999).toBeLessThanOrEqual(200);
     await expect(card.locator("h3")).toBeVisible();
    }
    const gallery=page.locator(".buyer-gallery-grid article").first();
    expect((await gallery.boundingBox())?.height??999).toBeLessThanOrEqual(180);
   }
  }
 }
});
