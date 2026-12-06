import {test,expect,type Page} from "@playwright/test";
const enabled=process.env.FOOD_OS_AUTH_E2E==="1";
const ownerOrg=process.env.FOOD_OS_E2E_OWNER_ORG??"";
test.describe("isolated authenticated browser checks",()=>{
 test.skip(!enabled,"Requires expressly configured isolated staging identities");
 async function login(page:Page,role:"OWNER"|"OUTSIDER"){
  const email=process.env["FOOD_OS_E2E_"+role+"_EMAIL"],password=process.env["FOOD_OS_E2E_"+role+"_PASSWORD"];
  if(!email||!password||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(ownerOrg)||process.env.FOOD_OS_E2E_ISOLATED!=="1")throw new Error("Missing approved staging fixture configuration");
  await page.goto("/en/auth/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page).toHaveURL(role==="OWNER"?/\/en(?:\/account(?:\/dashboard\/[\da-f-]+)?)?(?:\?|$)/:/\/en(?:\/account)?(?:\?|$)/);
 }
 test("owner can open account analytics and sign out",async({page})=>{
  await login(page,"OWNER");
  await page.goto("/en/account/dashboard/"+ownerOrg);
  await expect(page.getByRole("heading",{name:"This month · India time"})).toBeVisible();
  await page.goto("/en/account/finance/"+ownerOrg);
  await expect(page.getByRole("heading",{name:"Order finance and reconciliation"})).toBeVisible();
  for(const width of [320,768,1440]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);}
  await page.goto("/en/account/analytics?org="+ownerOrg);
  await expect(page.getByRole("heading",{name:"Enterprise commerce analytics"})).toBeVisible();
  await expect(page.locator('select[name="org"]')).toHaveValue(ownerOrg);
  await expect(page.getByRole("heading",{name:"Purchase orders issued"})).toBeVisible();
  await page.goto("/en/account");
  await page.getByRole("button",{name:"Sign out",exact:true}).click();
  await page.goto("/en/account/analytics");
  await expect(page).toHaveURL(/\/en\/auth\/login/);
 });
 test("outsider cannot select owner organisation",async({page})=>{
  await login(page,"OUTSIDER");
  const response=await page.goto("/en/account/finance/"+ownerOrg);expect(response?.status()).toBe(404);
  await page.goto("/en/account/analytics?org="+ownerOrg);
  await expect(page.getByRole("heading",{name:"Enterprise commerce analytics"})).toBeVisible();
  await expect(page.locator('select[name="org"] option[value="'+ownerOrg+'"]')).toHaveCount(0);
 });
});

test.describe("isolated administration browser checks",()=>{
 test.skip(!enabled||!process.env.FOOD_OS_E2E_ADMIN_EMAIL||!process.env.FOOD_OS_E2E_ADMIN_PASSWORD,"Requires approved isolated admin fixture");
 test("admin dispute tools fit mobile and explain an empty queue",async({page})=>{
  if(process.env.FOOD_OS_E2E_ISOLATED!=="1")throw new Error("Requires isolated test environment");
  await page.goto("/en/auth/login");await page.locator('input[name="email"]').fill(process.env.FOOD_OS_E2E_ADMIN_EMAIL!);await page.locator('input[name="password"]').fill(process.env.FOOD_OS_E2E_ADMIN_PASSWORD!);await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page).toHaveURL(/\/en\/account\/control$/);
  await page.goto("/en/account/disputes");
  await expect(page.getByRole("heading",{name:"Order disputes",exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:"Back to admin dashboard"})).toBeVisible();
  await expect(page.getByText("How does dispute review work?",{exact:true})).toBeVisible();
  for(const width of [320,360,768,1440]){
   await page.setViewportSize({width,height:850});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   await expect(page.locator(".workspace-top").getByRole("link",{name:"Home",exact:true})).toBeInViewport();
  }
 });
});

test.describe("user directory responsive management",()=>{
 test.skip(!enabled||!process.env.FOOD_OS_E2E_ADMIN_EMAIL||!process.env.FOOD_OS_E2E_ADMIN_PASSWORD,"Requires isolated admin fixture");
 test("admin user cards and role assignment do not compress account data",async({page})=>{
  if(process.env.FOOD_OS_E2E_ISOLATED!=="1")throw new Error("Requires isolated test environment");
  await page.goto("/en/auth/login");await page.locator('input[name="email"]').fill(process.env.FOOD_OS_E2E_ADMIN_EMAIL!);await page.locator('input[name="password"]').fill(process.env.FOOD_OS_E2E_ADMIN_PASSWORD!);await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await page.goto("/en/account/control");await expect(page.getByRole("heading",{name:"Who manages roles?"})).toBeVisible();
  await expect(page.locator(".fz-user-card")).toHaveCount(0);
  await page.getByRole("link",{name:"Users & organisations",exact:true}).click();
  await expect(page).toHaveURL(/view=users/);
  await expect(page.locator(".fz-user-card").first()).toBeVisible();
  for(const width of [320,360,390,768,1024,1440]){
   await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   expect((await page.locator(".fz-user-card").first().boundingBox())?.width??0).toBeGreaterThan(220);
  }
  const manage=page.getByText("Manage user & permissions",{exact:true}).first();if(await manage.count()){await manage.click();await expect(page.getByRole("button",{name:"Save permission",exact:true}).first()).toBeVisible();}
 });
});
