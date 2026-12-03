import {expect,test,type Locator} from "@playwright/test";

async function equalRows(cards:Locator){
 const rects=await cards.evaluateAll(elements=>elements.map(element=>{
  const rect=element.getBoundingClientRect();
  return {top:rect.top,width:rect.width,height:rect.height};
 }));
 const rows:typeof rects[]=[];
 for(const rect of rects){
  const row=rows.find(group=>Math.abs(group[0].top-rect.top)<2);
  if(row)row.push(rect);else rows.push([rect]);
 }
 for(const row of rows){
  expect(Math.max(...row.map(r=>r.height))-Math.min(...row.map(r=>r.height))).toBeLessThanOrEqual(1);
  expect(Math.max(...row.map(r=>r.width))-Math.min(...row.map(r=>r.width))).toBeLessThanOrEqual(1);
 }
}

test("homepage solution cards have identical dimensions, including translated content",async({page})=>{
 for(const locale of ["en","hi"]){
  for(const width of [320,360,390,768,1440]){
   await page.setViewportSize({width,height:850});
   await page.goto("/"+locale);
   await page.evaluate(async()=>{await document.fonts.ready;});
   const cards=page.locator(".fz-solution-card");
   await expect(cards).toHaveCount(8);
   await equalRows(cards);
   await equalRows(cards.locator(".section-visual"));
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   if(width<768){
    const rail=page.locator(".fz-solution-grid");
    const geometry=await rail.evaluate(element=>{
     const style=getComputedStyle(element),card=element.querySelector(".fz-solution-card")!;
     return {available:element.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),pair:2*card.getBoundingClientRect().width+parseFloat(style.columnGap)};
    });
    expect(Math.abs(geometry.available-geometry.pair)).toBeLessThanOrEqual(2);
    await expect(rail).toHaveCSS("scroll-snap-type","x mandatory");
   }
  }
 }
});

test("public business and learning card grids align every row without page overflow",async({page})=>{
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:850});
  for(const [path,selector] of [["/en/learn",".fz-guide-card"],["/en/quote?kind=packaging",".fz-business-card"],["/en/manufacturers",".fz-business-card"],["/en/services?kind=packaging",".fz-business-card"]] as const){
   await page.goto(path);
   await page.evaluate(async()=>{await document.fonts.ready;});
   const cards=page.locator(selector);
   await expect(cards.first()).toBeVisible();
   // Separate grids can have different widths; compare each grid independently.
   const grids=page.locator(selector===".fz-guide-card"?".fz-guide-grid":".fz-business-grid");
   for(const grid of await grids.all())await equalRows(grid.locator(selector));
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  }
 }
});
