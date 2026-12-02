import { expect, test } from "@playwright/test";

test("account requires identity configuration and offers a localized sign-in route", async ({ page }) => {
  await page.goto("/hi");
  await page.getByRole("link", { name: "खाता" }).click();
  await expect(page).toHaveURL(/\/hi\/auth\/login(?:\?status=unavailable)?$/);
  await expect(page.getByRole("heading", { name: "साइन इन करें" })).toBeVisible();
});

test("an unverifiable callback stays on this application", async ({ request }) => {
  const response = await request.get("/en/auth/callback?next=https://example.invalid", { maxRedirects: 0 });
  expect(response.status()).toBe(303);
  const location = new URL(response.headers().location);
  expect(location.pathname).toBe("/en/auth/login");
  expect(location.searchParams.get("status")).toBe("callback-error");
  expect(location.hostname).not.toBe("example.invalid");
  expect(response.headers()["cache-control"]).toContain("no-store");
});
