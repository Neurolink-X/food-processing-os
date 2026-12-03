import {test,expect} from "@playwright/test";
test("home workflow illustrations are local, bounded and responsive",async({page})=>{
 await page.goto("/en");
 const images=page.locator('main img[src^="/visuals/"]');
 await expect(images).toHaveCount(3);
 for(const image of await images.all()){
  const src=await image.getAttribute("src");
  const response=await page.request.get(src!);
  expect(response.ok()).toBeTruthy();
  expect((await response.body()).byteLength).toBeLessThan(8000);
  await expect(image).toHaveAttribute("width","640");
  await expect(image).toHaveAttribute("height","360");
 }
});
test("notification centre requires a signed-in account",async({page})=>{
 await page.goto("/en/account/notifications");
 await expect(page).toHaveURL(/\/en\/auth\/login/);
});
