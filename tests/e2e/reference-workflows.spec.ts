import {test,expect} from "@playwright/test";
test("manufacturer directory has workflow guidance and rejects malformed profile identifiers",async({page,request})=>{
 await page.goto("/en/manufacturers");
 await expect(page.getByRole("navigation",{name:"Manufacturing journey"})).toBeVisible();
 expect((await request.get("/en/manufacturers/not-a-valid-id")).status()).toBe(404);
});
test("service search preserves the requested service kind",async({page})=>{
 await page.goto("/en/services?kind=packaging");
 await page.getByRole("searchbox",{name:"Search current service directory"}).fill("pouch");
 await page.getByRole("button",{name:"Search",exact:true}).click();
 expect(new URL(page.url()).searchParams.get("kind")).toBe("packaging");
 await expect(page.getByRole("searchbox",{name:"Search current service directory"})).toHaveValue("pouch");
});
