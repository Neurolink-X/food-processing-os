import { expect, test } from "@playwright/test";

test("visitors can open the Hindi ingredient catalog", async ({ page }) => {
  await page.goto("/hi");
  const menu=page.getByRole("button",{name:"मेनू",exact:true});
  if(await menu.isVisible())await menu.click();
  await page.getByRole("link", { name: "खाद्य सामग्री", exact: true }).click();
  await expect(page).toHaveURL(/\/hi\/ingredients$/);
  await expect(page.getByRole("heading", { name: "खाद्य सामग्री", exact: true, level: 1 })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
});

test("supplier and evidence workspaces require an authenticated account", async ({ request }) => {
  for (const path of ["/en/account/evidence", "/en/account/supplier/c05f003e-70ea-4cad-ab67-27413a342111"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe("/en/auth/login");
  }
});

test("ingredient search retains the submitted query", async ({ page }) => {
  await page.goto("/en/ingredients");
  await page.getByRole("searchbox").fill("banana powder");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=banana\+powder/);
  await expect(page.getByRole("searchbox")).toHaveValue("banana powder");
});

test("RFQ workspace redirects signed-out visitors", async ({ request }) => {
  const response = await request.get("/en/account/rfqs", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("/en/auth/login");
});

test("batch stock requires a signed-in supplier", async ({ request }) => {
  const response = await request.get("/hi/account/supplier/c05f003e-70ea-4cad-ab67-27413a342111/stock", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("/hi/auth/login");
});

test("supplier batch traceability requires a signed-in session", async ({ request }) => {
  const response = await request.get("/en/account/supplier/c05f003e-70ea-4cad-ab67-27413a342111/stock/trace", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("/en/auth/login");
});
