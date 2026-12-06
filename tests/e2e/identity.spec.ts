import { expect, test } from "@playwright/test";

test("account requires identity configuration and offers a localized sign-in route", async ({ page }) => {
  await page.goto("/hi");
  await page.getByRole("banner").getByRole("link", { name: "खाता", exact:true }).click();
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

test("business and platform review routes require a verified session", async ({ request }) => {
  const accountPaths = [
    "/en/account/business/a04f003e-70ea-4cad-ab67-27413a342111",
    "/hi/account/reviews",
  ];
  for (const path of accountPaths) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe(`/${path.split("/")[1]}/auth/login`);
  }
});

test("Google callback without a valid browser intent fails safely", async ({request}) => {
 const response=await request.get("/en/auth/google/callback?next=https://example.invalid",{maxRedirects:0});
 expect(response.status()).toBe(303);const location=new URL(response.headers().location);expect(location.pathname).toBe("/en/auth/login");expect(location.searchParams.get("status")).toBe("google-error");expect(location.hostname).not.toBe("example.invalid");expect(response.headers()["cache-control"]).toContain("no-store");
});

test("retail checkout preserves an allowlisted offer through sign-in",async({request})=>{
 const offer="a04f003e-70ea-4cad-ab67-27413a342111";
 const response=await request.get("/en/account/direct?offer="+offer,{maxRedirects:0});
 expect(response.status()).toBe(307);
 const url=new URL(response.headers().location,"https://example.invalid");
 expect(url.pathname).toBe("/en/auth/login");expect(url.searchParams.get("next")).toBe("/en/account/direct?offer="+offer);
});
test("guest header session never exposes user identity or caches the response",async({request})=>{
 const response=await request.get("/en/auth/session");expect(response.ok()).toBeTruthy();
 expect(await response.json()).toEqual({signedIn:false});expect(response.headers()["cache-control"]).toContain("no-store");
});
test("header brand remains readable in dark mode",async({page})=>{
 await page.emulateMedia({colorScheme:"dark"});await page.setViewportSize({width:360,height:800});await page.goto("/en");
 await expect(page.locator(".site-brand-copy>span")).toHaveCSS("color","rgb(16, 61, 48)");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(361);
});

test("admin business role correction requires authentication",async({request})=>{const r=await request.get("/en/account/control/roles/a04f003e-70ea-4cad-ab67-27413a342111",{maxRedirects:0});expect(r.status()).toBe(307);expect(r.headers().location).toBe("/en/auth/login");});
