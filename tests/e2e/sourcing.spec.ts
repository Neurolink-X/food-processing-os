import { expect, test } from "@playwright/test";

test("public harvest discovery is localized and workspace requires authentication", async ({ page, request }) => {
  await page.goto("/hi");
  const menu=page.getByRole("button",{name:"मेनू",exact:true});
  if(await menu.isVisible())await menu.click();
  await page.getByRole("link", { name: "फसल की खरीद", exact: true }).click();
  await expect(page).toHaveURL(/\/hi\/harvest$/);
  await expect(page.getByRole("heading", { name: "फसल की खरीद" })).toBeVisible();
  const response = await request.get("/hi/account/sourcing", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("/hi/auth/login");
});

test("processing calculator estimates batch cost locally", async ({ page }) => {
  await page.goto("/en/processing-cost");
  const calculator=page.getByRole("main");
  for (const [label, amount] of [
    ["Raw material (kg)", "100"], ["Saleable yield (%)", "75"], ["Raw material price (INR/kg)", "30"],
    ["Processing cost per batch (INR)", "500"], ["Packaging cost per batch (INR)", "250"], ["Expected sale price (INR/kg)", "70"],
  ]) {
    await calculator.getByLabel(label, { exact: true }).fill(amount);
  }
  await calculator.getByRole("button", { name: "Calculate batch estimate" }).click();
  await expect(page.getByText("75 kg", { exact: true })).toBeVisible();
  await expect(page.getByText("₹3,750.00", { exact: true })).toBeVisible();
  await expect(page.getByText("₹50.00", { exact: true })).toBeVisible();
  await expect(page.getByText("₹1,500.00", { exact: true })).toBeVisible();
  await calculator.getByLabel("Saleable yield (%)",{exact:true}).fill("80");
  await expect(calculator.getByText("75 kg",{exact:true})).toHaveCount(0);
  await expect(page).toHaveURL(/\/en\/processing-cost$/);
});

test("warehouse receiving requires authentication",async({request})=>{for(const locale of ["en","hi"]){const response=await request.get(`/${locale}/account/warehouses`,{maxRedirects:0});expect(response.status()).toBe(307);expect(response.headers().location).toBe(`/${locale}/auth/login`)}});
