import {test,expect} from "@playwright/test";
test("home uses editorial photography and remains light on dark-mode devices",async({page})=>{
 await page.emulateMedia({colorScheme:"dark"});
 await page.goto("/en");
 await expect(page.locator('.hero-visual a, .section-visual a')).toHaveCount(0);
 const image=page.locator(".editorial-hero img");
 await expect(image).toHaveCount(1);
 await expect.poll(()=>image.evaluate((node:HTMLImageElement)=>node.complete&&node.naturalWidth>0),{timeout:15000}).toBeTruthy();
 await expect(image).toHaveAttribute("src",/^(\/visuals\/|\/_next\/image\?)/);
 await expect(image).toHaveAttribute("width","1120");await expect(image).toHaveAttribute("height","630");
 await expect(page.locator("body")).toHaveCSS("background-color","rgb(245, 247, 241)");
 await expect(page.getByRole("heading",{level:1})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Who is FoodZeno for?"})).toBeVisible();
});
test("notification centre requires a signed-in account",async({page})=>{
 await page.goto("/en/account/notifications");
 await expect(page).toHaveURL(/\/en\/auth\/login/);
});
