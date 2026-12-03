import {expect,test} from "@playwright/test";
for(const [kind,path,term] of [["ingredients","ingredients","mango pulp"],["manufacturing","manufacturers","Kanpur"],["private-label","manufacturers","Noida"],["packaging","services","pouch"],["laboratory","services","microbiology"],["farm","harvest","wheat"]] as const){
 test("quote routes "+kind+" to matching directory",async({page})=>{
  await page.goto("/en/quote?kind="+kind);
  await expect(page.getByRole("heading",{level:1})).toBeVisible();
  await expect(page.locator(".fz-quote-options a[aria-current=page]")).toHaveAttribute("href",new RegExp("kind="+kind));
  await page.getByRole("searchbox",{name:"Search requirement"}).fill(term);
  await page.getByRole("button",{name:"Find matching partners"}).click();
  await expect(page).toHaveURL(new RegExp("/en/"+path+"\\?"));
  const query=new URL(page.url()).searchParams;
  expect(query.get("q")).toBe(term);
  if(path==="services")expect(query.get("kind")).toBe(kind);
 });
}
test("Hindi quote language, valid navigation and invalid service detail",async({page,request})=>{
 await page.goto("/hi/quote?kind=packaging");
 await expect(page.locator("html")).toHaveAttribute("lang","hi");
 await expect(page.locator(".fz-quote-options a[aria-current=page]")).toHaveAttribute("href",/kind=packaging/);
 const invalid=await request.get("/en/services/invalid?kind=packaging");
 expect(invalid.status()).toBe(404);
});
