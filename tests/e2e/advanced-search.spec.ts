import {test,expect} from "@playwright/test";
test("advanced filters retain query state and clear cleanly",async({page})=>{
 await page.goto("/en/ingredients?q=fruit&low=50&price=55&moq=2&pack=0.5&sort=price_asc");
 for(const [name,value] of Object.entries({q:"fruit",low:"50",price:"55",moq:"2",pack:"0.5"}))await expect(page.locator('input[name="'+name+'"]')).toHaveValue(value);
 await expect(page.locator('select[name="sort"]')).toHaveValue("price_asc");
 await page.getByRole("link",{name:"Clear filters"}).click();
 await expect(page).toHaveURL(/\/en\/ingredients$/);
 await expect(page.locator('input[name="q"]')).toHaveValue("");
});
