import {expect,test} from "@playwright/test";

const cases = [
  {kind:"ingredients",path:"ingredients",term:"spices",business:"Synthite"},
  {kind:"manufacturing",path:"manufacturers",term:"snacks",business:"Rochiram Foods"},
  {kind:"private-label",path:"manufacturers",term:"namkeen",business:"Bharat Namkeens"},
  {kind:"packaging",path:"services",term:"pouch",business:"UFlex"},
  {kind:"laboratory",path:"services",term:"food testing",business:"Eurofins India"},
  {kind:"farm",path:"harvest",term:"vegetables",business:"Ninjacart"}
] as const;

for(const {kind,path,term,business} of cases){
  test("supplier search "+kind+" displays public matches and connects registered directory",async({page})=>{
    await page.goto("/en/quote?kind="+kind);
    await expect(page.getByRole("heading",{level:1})).toHaveText("Find suppliers and get a price.");
    await expect(page.locator(".fz-discovery-categories a[aria-current=page]")).toHaveAttribute("href",new RegExp("kind="+kind));
    await expect(page.locator(".fz-breadcrumb")).toHaveCount(0);
    await page.getByRole("searchbox",{name:"Search product, business or location"}).fill(term);
    await page.getByRole("button",{name:"Find suppliers"}).click();
    await expect(page).toHaveURL(/\/en\/quote\?/);
    await expect.poll(()=>new URL(page.url()).searchParams.get("q")).toBe(term);
    const publicDirectory=page.getByRole("region",{name:"Public business references"});
    await expect(publicDirectory.getByRole("heading",{name:business,exact:true})).toBeVisible();
    await expect(publicDirectory.getByText("These businesses are not confirmed FoodZeno sellers",{exact:false})).toBeVisible();
    const directory=page.locator("#supplier-results").getByRole("link",{name:"Browse all listings"});
    await expect(directory).toHaveAttribute("href",new RegExp("/en/"+path+"\\?"));
    await directory.click();
    await expect(page).toHaveURL(new RegExp("/en/"+path+"\\?"));
    expect(new URL(page.url()).searchParams.get("q")).toBe(term);
    if(path==="services")expect(new URL(page.url()).searchParams.get("kind")).toBe(kind);
    if(kind==="private-label")expect(new URL(page.url()).searchParams.get("kind")).toBe("private_label");
  });
}

test("Hindi search preserves category and matches a Hindi packaging term",async({page})=>{
  await page.goto("/hi/quote?kind=packaging");
  await expect(page.locator("html")).toHaveAttribute("lang","hi");
  await page.getByRole("searchbox",{name:"उत्पाद, व्यवसाय या स्थान खोजें"}).fill("पाउच");
  await page.getByRole("button",{name:"सप्लायर खोजें"}).click();
  await expect(page.getByRole("region",{name:"सार्वजनिक व्यवसाय जानकारी"}).getByRole("heading",{name:"UFlex",exact:true})).toBeVisible();
  await expect(page.locator(".fz-discovery-categories a[aria-current=page]")).toHaveAttribute("href",/kind=packaging/);
});

test("unmatched query is not represented as a verified result",async({page})=>{
  await page.goto("/en/quote?kind=ingredients&q=zznonexistent999");
  await expect(page.getByText("No exact public reference matched your search.",{exact:false})).toBeVisible();
  await expect(page.getByRole("region",{name:"Public business references"}).getByRole("link",{name:"View business"}).first()).toBeVisible();
});

test("public profile opens source website and prepares an unsent message",async({page})=>{
  await page.goto("/en/businesses/uflex");
  await expect(page.getByRole("heading",{level:1})).toHaveText("UFlex");
  await expect(page.getByText("not a verified FoodZeno merchant",{exact:false})).toBeVisible();
  await expect(page.getByRole("link",{name:"Open official website"})).toHaveAttribute("href","https://www.uflexltd.com/packaging-contact-us.php");
  await page.getByRole("textbox",{name:"Product or service"}).fill("Food pouches");
  await page.getByRole("textbox",{name:"Quantity and unit"}).fill("5000 pieces");
  await page.getByRole("textbox",{name:"Delivery location"}).fill("Kanpur");
  await page.getByRole("button",{name:"Prepare message"}).click();
  await expect(page.locator("#prepared-requirement")).toHaveValue(/Food pouches/);
  await expect(page.locator("#prepared-requirement")).toHaveValue(/5000 pieces/);
  await expect(page).toHaveURL(/\/en\/businesses\/uflex$/);
  await expect(page.getByRole("button",{name:"Copy message"})).toBeVisible();
});

test("invalid business, guide and service paths are rejected",async({request})=>{
  for(const path of ["/en/businesses/unknown-id","/en/learn/unknown-id","/en/services/invalid?kind=packaging"]){
    const response=await request.get(path);
    expect(response.status()).toBe(404);
  }
});

test("learning hub links to practical guides and checklist actually responds",async({page})=>{
  await page.goto("/en/learn");
  await expect(page.locator(".fz-guide-card")).toHaveCount(11);
  await page.locator('.fz-guide-card[href="/en/learn/packaging"]').click();
  await expect(page.getByRole("heading",{level:1})).toHaveText("Select the right food packaging");
  const checklist=page.locator(".fz-guide-checklist");
  await expect(checklist.getByRole("checkbox")).toHaveCount(4);
  await checklist.getByRole("checkbox").first().check();
  await expect(checklist.locator("progress")).toHaveAttribute("value","1");
  await checklist.getByRole("button",{name:"Reset checklist"}).click();
  await expect(checklist.locator("progress")).toHaveAttribute("value","0");
  await page.goto("/en/learn/compliance");
  await expect(page.getByRole("heading",{level:1})).toHaveText("Build food safety and compliance readiness");
  await expect(page.getByRole("heading",{name:"Verify the applicable licence or registration"})).toBeVisible();
  await expect(page.locator(".fz-guide-checklist").getByRole("checkbox")).toHaveCount(5);
});

test("public buyer pages remove technical breadcrumb and fit mobile widths",async({page})=>{
  for(const width of [320,360,768,1440]){
    await page.setViewportSize({width,height:800});
    for(const path of ["/en/quote?kind=packaging","/hi/quote?kind=ingredients","/en/businesses/uflex","/hi/learn/packaging"]){
      await page.goto(path);
      await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
      await expect(page.locator(".fz-breadcrumb")).toHaveCount(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    }
  }
});

test("supplier discovery shows researched businesses without external marketplace links",async({page})=>{
  await page.goto("/en/quote?kind=ingredients&q=onion%20powder");
  const directory=page.getByRole("region",{name:"Public business references"});
  await expect(directory.getByRole("heading",{name:"Jain Farm Fresh Foods Ltd",exact:true})).toBeVisible();
  await expect(directory.locator('a[href*="indiamart.com"],a[href*="google.com/search"]')).toHaveCount(0);
  await directory.getByRole("link",{name:"View business"}).first().click();
  await expect(page.getByRole("heading",{level:1})).toHaveText("Jain Farm Fresh Foods Ltd");
  await expect(page.locator('a[href="tel:+912572260033"]').first()).toBeVisible();
  await expect(page.locator('a[href*="indiamart.com"],a[href*="google.com/search"]')).toHaveCount(0);
});

test("packaging supplier search supports product and city, then published email contact",async({page})=>{
  await page.goto("/en/quote?kind=packaging&q=retort%20sahibabad");
  const directory=page.getByRole("region",{name:"Public business references"});
  await expect(directory.getByRole("heading",{name:"Paharpur 3P",exact:true})).toBeVisible();
  await directory.getByRole("link",{name:"View business"}).first().click();
  await expect(page.getByRole("heading",{level:1})).toHaveText("Paharpur 3P");
  await expect(page.getByRole("link",{name:"Email business",exact:true})).toHaveAttribute("href","mailto:domesticsales@paharpur3p.com");
  await expect(page.getByRole("link",{name:"Call business",exact:true})).toHaveAttribute("href","tel:+911204389100");
});

test("private label search supports cross-sector researched manufacturing records",async({page})=>{
  await page.goto("/en/quote?kind=private-label&q=cookies");
  await expect(page.getByRole("region",{name:"Public business references"}).getByRole("heading",{name:"Qoot Food Limited",exact:true})).toBeVisible();
});
