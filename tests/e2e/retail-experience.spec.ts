import {test,expect} from "@playwright/test";
test("retail search and channel controls preserve current page",async({page})=>{
 await page.goto("/en/shop?page=2");
 await page.getByRole("link",{name:"Direct from brands",exact:true}).click();
 await expect(page).toHaveURL(/channel=d2c/);
 await page.getByRole("searchbox",{name:"Search this page"}).fill("millet");
 await page.getByLabel("Sort this page").selectOption("price_asc");
 await page.getByRole("button",{name:"Apply",exact:true}).click();
 await expect(page).toHaveURL(/q=millet/);
 await expect(page.getByRole("searchbox",{name:"Search this page"})).toHaveValue("millet");
 expect(new URL(page.url()).searchParams.get("page")).toBe("2");
 await expect(page.getByLabel("Sort this page")).toHaveValue("price_asc");
});
