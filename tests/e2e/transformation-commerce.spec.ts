import {test,expect} from "@playwright/test";
test("catalogue view selection and manufacturer search preserve public workflows",async({page})=>{
 await page.goto("/en/catalog");await page.getByRole("link",{name:"List",exact:true}).click();await expect(page).toHaveURL(/view=list/);await expect(page.getByRole("link",{name:"List",exact:true})).toHaveAttribute("aria-current","page");
 await page.goto("/en/manufacturers");await page.getByRole("searchbox",{name:"Manufacturer name or location"}).fill("Pune");await page.getByRole("button",{name:"Search",exact:true}).click();await expect(page).toHaveURL(/q=Pune/);
});
test("technical offer rejects malformed public identifiers",async({request})=>{expect((await request.get("/en/catalog/offer?product=bad&listing=bad")).status()).toBe(404);});
