import {test,expect} from "@playwright/test";
import {existsSync} from "node:fs";
import {join} from "node:path";
test("home removes legacy cartoons and renders a responsive local photo when installed",async({page})=>{
 await page.goto("/en");
 await expect(page.locator('main img[src$=".svg"]')).toHaveCount(0);
 const image=page.locator('main img[src="/visuals/realistic/hero.webp"]');
 const present=existsSync(join(process.cwd(),"apps/web/public/visuals/realistic/hero.webp"))||existsSync(join(process.cwd(),"public/visuals/realistic/hero.webp"));
 await expect(image).toHaveCount(present?1:0);
 if(present){const response=await page.request.get("/visuals/realistic/hero.webp");expect(response.ok()).toBeTruthy();expect((await response.body()).byteLength).toBeLessThan(150000);await expect(image).toHaveAttribute("width","1120");await expect(image).toHaveAttribute("height","630");}
 await expect(page.getByRole("heading",{level:1})).toBeVisible();
});
test("notification centre requires a signed-in account",async({page})=>{
 await page.goto("/en/account/notifications");
 await expect(page).toHaveURL(/\/en\/auth\/login/);
});
