import { expect, test } from "@playwright/test";

test("public pages switch languages and preserve document language", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("From ingredient sourcing to food manufacturing");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("link", { name: "हिन्दी" }).click();
  await expect(page).toHaveURL(/\/hi$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("खाद्य सामग्री की खरीद से उत्पादन तक");
  await expect(page.getByRole("link", { name: "हिन्दी" })).toHaveAttribute("aria-current", "page");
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
