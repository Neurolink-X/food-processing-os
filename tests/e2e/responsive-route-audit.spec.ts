import {expect,test} from "@playwright/test";

const id="a04f003e-70ea-4cad-ab67-27413a342111";
const publicRoutes=[
  "/en","/hi","/en/shop","/en/catalog","/en/ingredients","/en/manufacturers",
  "/en/harvest","/en/services?kind=laboratory","/en/services?kind=packaging",
  "/en/label-studio","/en/learn","/hi/learn","/en/learn/compliance",
  "/en/processing-cost","/en/quote","/en/businesses/uflex","/hi/businesses/uflex","/en/auth/login","/en/auth/signup","/en/auth/forgot","/en/auth/reset","/hi/auth/reset"
];
const privateRoutes=[
  "/en/account","/hi/account",
  `/en/account/dashboard/${id}`,"/en/account/direct","/en/account/rfqs",
  "/en/account/checkout",`/en/account/procurement/${id}`,
  `/en/account/supplier/${id}`,`/en/account/supplier/${id}/stock`,
  `/en/account/supplier/${id}/stock/trace`,"/en/account/manufacturing",
  `/en/account/manufacturing/capacity/${id}`,"/en/account/services",
  "/en/account/sourcing","/en/account/warehouses",`/en/account/finance/${id}`,
  "/en/account/billing","/en/account/research","/en/account/control",
  "/en/account/disputes","/en/account/notifications","/en/account/analytics",
  `/en/account/audit/${id}`,`/en/account/business/${id}`,
  `/en/account/control/roles/${id}`,"/en/account/evidence",
  "/en/account/export-review","/en/account/master-catalog","/en/account/platform",
  "/en/account/reviews",`/en/account/services/laboratory/${id}`,
  `/en/account/supplier/${id}/direct`,
  `/en/account/supplier/${id}/specifications`
];

test("complete route matrix stays inside mobile, tablet and desktop viewports",async({page},testInfo)=>{
  test.skip(testInfo.project.name!=="desktop","One Chromium context explicitly exercises all target viewport widths.");
  test.setTimeout(240000);
  for(const width of [320,360,390,768,1024,1440,1920]){
    await page.setViewportSize({width,height:900});
    for(const route of publicRoutes){
      const response=await page.goto(route);
      expect(response?.ok(),route+" at "+width+"px").toBeTruthy();
      await expect(page.getByRole("main"),route+" at "+width+"px").toBeVisible();
      const layout=await page.evaluate(()=>({
        viewport:window.innerWidth,
        document:document.documentElement.scrollWidth,
        body:document.body.scrollWidth
      }));
      expect(layout.document,route+" document overflow at "+width+"px").toBeLessThanOrEqual(layout.viewport+1);
      expect(layout.body,route+" body overflow at "+width+"px").toBeLessThanOrEqual(layout.viewport+1);
    }
    for(const route of privateRoutes){
      await page.goto(route);
      const locale=route.startsWith("/hi/")?"hi":"en";
      await expect(page).toHaveURL(new RegExp("/"+locale+"/auth/login(?:\\?|$)"),route+" must remain protected at "+width+"px");
      const layout=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
      expect(layout.document,route+" auth-shell overflow at "+width+"px").toBeLessThanOrEqual(layout.viewport+1);
    }
  }
});

test("published manufacturer profiles stay responsive in English and Hindi",async({page},testInfo)=>{
  test.skip(testInfo.project.name!=="desktop","Viewport matrix is explicitly controlled in this test.");
  test.setTimeout(180000);
  await page.setViewportSize({width:390,height:900});
  await page.goto("/en/manufacturers");
  const profile=page.locator('a[href^="/en/manufacturers/"]').first();
  if(await profile.count()===0)test.skip(true,"No published manufacturer profile exists in the configured test database.");
  const href=await profile.getAttribute("href");
  if(!href)throw new Error("Published manufacturer link has no destination");
  for(const locale of ["en","hi"]){
    const localized=href.replace(/^\/en\//,"/"+locale+"/");
    for(const width of [320,360,390,768,1024,1440,1920]){
      await page.setViewportSize({width,height:900});
      const response=await page.goto(localized);
      expect(response?.status(),localized+" at "+width+"px").toBe(200);
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    }
  }
});

test("published laboratory and packaging service details stay responsive",async({page},testInfo)=>{
  test.skip(testInfo.project.name!=="desktop","Viewport matrix is explicitly controlled in this test.");
  test.setTimeout(180000);
  const hrefs:string[]=[];
  for(const kind of ["packaging","laboratory"]){
    await page.setViewportSize({width:390,height:900});
    await page.goto("/en/services?kind="+kind);
    const link=page.locator('a[href^="/en/services/"]').first();
    if(await link.count()) {
      const href=await link.getAttribute("href");
      if(href)hrefs.push(href);
    }
  }
  if(hrefs.length===0)test.skip(true,"No published service detail exists in the configured test database.");
  for(const href of hrefs){
    for(const locale of ["en","hi"]){
      const localized=href.replace(/^\/en\//,"/"+locale+"/");
      for(const width of [320,360,390,768,1024,1440,1920]){
        await page.setViewportSize({width,height:900});
        const response=await page.goto(localized);
        expect(response?.status(),localized+" at "+width+"px").toBe(200);
        await expect(page.getByRole("main")).toBeVisible();
        await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
      }
    }
  }
});

test("published catalogue offers stay responsive in English and Hindi",async({page},testInfo)=>{
  test.skip(testInfo.project.name!=="desktop","Viewport matrix is explicitly controlled in this test.");
  test.setTimeout(180000);
  await page.setViewportSize({width:390,height:900});
  await page.goto("/en/catalog");
  const product=page.locator(".catalog-card a[href*='product=']").first();
  if(await product.count()===0)test.skip(true,"No published master-catalog product exists in the configured test database.");
  const productHref=await product.getAttribute("href");
  if(!productHref)throw new Error("Published catalogue product link has no destination");
  await page.goto(new URL(productHref,page.url()).toString());
  const offer=page.locator('a[href^="/en/catalog/offer?"]').first();
  if(await offer.count()===0)test.skip(true,"No published supplier offer exists for the available catalogue product.");
  const offerHref=await offer.getAttribute("href");
  if(!offerHref)throw new Error("Published catalogue offer link has no destination");
  for(const locale of ["en","hi"]){
    const localized=offerHref.replace(/^\/en\//,"/"+locale+"/");
    for(const width of [320,360,390,768,1024,1440,1920]){
      await page.setViewportSize({width,height:900});
      const response=await page.goto(localized);
      expect(response?.status(),localized+" at "+width+"px").toBe(200);
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    }
  }
});

test("content grids keep consistent card widths and row alignment across locales and breakpoints",async({page},testInfo)=>{
  test.setTimeout(180000);
  test.skip(testInfo.project.name!=="desktop","Viewport matrix is explicitly controlled in this test.");
  for(const locale of ["en","hi"]){
    for(const width of [320,360,390,768,1024,1440,1920]){
      await page.setViewportSize({width,height:900});
      for(const [route,gridSelector,cardSelector] of [
        ["/"+locale,".fz-solution-grid",".fz-solution-card"],
        ["/"+locale+"/learn",".fz-guide-grid",".fz-guide-card"],
        ["/"+locale+"/manufacturers",".maker-grid",".maker-card"],
        ["/"+locale+"/manufacturers",".fz-business-grid",".fz-business-card"],
        ["/"+locale+"/services?kind=packaging",".catalog-grid",".service-card"],
        ["/"+locale+"/services?kind=packaging",".fz-business-grid",".fz-business-card"]
      ] as const){
        await page.goto(route);
        const grids=page.locator(gridSelector);
        for(const grid of await grids.all()){
          const cards=grid.locator(cardSelector);
          const count=await cards.count();
          if(count<2)continue;
          const boxes=await cards.evaluateAll(nodes=>nodes.map(node=>{
            const rect=node.getBoundingClientRect();
            return {top:Math.round(rect.top),width:rect.width,height:rect.height};
          }));
          const rows=new Map<number,typeof boxes>();
          for(const box of boxes)rows.set(box.top,[...(rows.get(box.top)||[]),box]);
          for(const [top,row] of rows){
            expect(Math.max(...row.map(x=>x.width))-Math.min(...row.map(x=>x.width)),route+" card width alignment at "+width+"px row "+top).toBeLessThanOrEqual(2);
            expect(Math.max(...row.map(x=>x.height))-Math.min(...row.map(x=>x.height)),route+" card height alignment at "+width+"px row "+top).toBeLessThanOrEqual(2);
          }
        }
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
        expect(overflow,route+" horizontal overflow at "+width+"px").toBeLessThanOrEqual(1);
      }
    }
  }
});
