import { expect, test } from "@playwright/test";

test("public pages switch languages and preserve document language", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good food begins with better ingredients.");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const menu=page.getByRole("button",{name:"Menu",exact:true});
  if(await menu.isVisible())await menu.click();
  await page.getByRole("navigation",{name: "Primary navigation"}).getByRole("link", { name: "हिन्दी",exact:true }).click();
  await expect(page).toHaveURL(/\/hi$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("बेहतर खाद्य उत्पादों की बेहतर शुरुआत।");
  const hindiMenu=page.getByRole("button",{name:"मेनू",exact:true});
  if(await hindiMenu.isVisible())await hindiMenu.click();
  await expect(page.getByRole("navigation",{name: "मुख्य नेविगेशन"}).getByRole("link", { name: "हिन्दी",exact:true })).toHaveAttribute("aria-current", "page");
});

test("liveness reports only process status and is never cached", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(await response.json()).toEqual({ status: "ok" });
});

test("unsupported locale returns not found", async ({ request }) => {
  const response = await request.get("/fr");
  expect(response.status()).toBe(404);
});
