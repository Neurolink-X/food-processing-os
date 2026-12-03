import {expect,test} from "@playwright/test";
test("private label concept edits safely and resets",async({page})=>{
 await page.goto("/en/label-studio");
 await page.getByLabel("Brand name",{exact:true}).fill("Test & Co");
 await page.getByLabel("Product name",{exact:true}).fill("<script>draft</script>");
 await page.getByLabel("Pack format").selectOption("jar");
 await page.getByLabel("Colour palette").selectOption("navy");
 const preview=page.getByRole("img",{name:"Front-panel draft preview"});
 await expect(preview.getByText("Test & Co",{exact:true})).toBeVisible();
 await expect(preview.getByText("<script>draft</script>",{exact:true})).toBeVisible();
 await expect(preview.locator("script")).toHaveCount(0);
 await expect(preview.getByText("CONCEPT — NOT FOR SALE",{exact:true})).toBeVisible();
 const download=page.waitForEvent("download");
 await page.getByRole("button",{name:"Export draft SVG"}).click();
 expect((await download).suggestedFilename()).toBe("private-label-concept.svg");
 await page.getByRole("button",{name:"Reset draft"}).click();
 await expect(page.getByLabel("Brand name",{exact:true})).toHaveValue("");
 await page.goto("/hi/label-studio");
 await expect(page.getByRole("heading",{name:"निजी ब्रांड डिज़ाइन स्टूडियो"})).toBeVisible();
});

test("concept studio undo and redo preserve local draft",async({page})=>{
 await page.goto("/en/label-studio");
 const brand=page.getByLabel("Brand name",{exact:true});
 await brand.fill("First");await brand.fill("Second");
 await page.getByRole("button",{name:"Undo",exact:true}).click();await expect(brand).toHaveValue("First");
 await page.getByRole("button",{name:"Redo",exact:true}).click();await expect(brand).toHaveValue("Second");
});
