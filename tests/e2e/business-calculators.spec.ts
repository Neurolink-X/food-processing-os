import {expect,test} from "@playwright/test";
import {calculateBusiness} from "../../apps/web/src/lib/business-calculators";
function values(result:ReturnType<typeof calculateBusiness>){return Object.fromEntries((result??[]).map(x=>[x.key,x.value]));}
test("drying preserves dry solids and rejects invalid moisture",()=>{
 expect(values(calculateBusiness("drying",{raw:"100",initialMoisture:"80",finalMoisture:"10",dryLoss:"0"}))).toEqual({output:"22.22",massLoss:"77.78",yieldResult:"22.22"});
 expect(calculateBusiness("drying",{raw:"100",initialMoisture:"10",finalMoisture:"80",dryLoss:"0"})).toBeNull();
});
test("landed cost includes entered direct costs exactly",()=>{
 expect(values(calculateBusiness("landed",{quantity:"10",unitCost:"12.35",packaging:"5",freight:"20",duty:"2.5",other:"0"}))).toEqual({goods:"123.50",total:"151.00",landedPerKg:"15.10"});
});
test("break-even rounds units up and keeps losses visible",()=>{
 expect(values(calculateBusiness("breakEven",{salePrice:"100",variableCost:"70",fixedCost:"1000",plannedUnits:"30"}))).toEqual({unitContribution:"30.00",contributionPercent:"30.00",breakEvenUnits:"34.00",operatingEstimate:"-100.00"});
 expect(values(calculateBusiness("breakEven",{salePrice:"20",variableCost:"30",fixedCost:"100",plannedUnits:"2"})).breakEvenUnits).toBeNull();
});
test("capacity, cash payback and funding retain their separate assumptions",()=>{
 expect(values(calculateBusiness("capacity",{rate:"10",hours:"8",days:"25",utilisation:"75",yield:"80"}))).toEqual({theoretical:"2000.00",output:"1200.00"});
 expect(calculateBusiness("capacity",{rate:"10",hours:"25",days:"25",utilisation:"75",yield:"80"})).toBeNull();
 expect(values(calculateBusiness("payback",{investment:"10000",monthlyInflow:"2000",monthlyOutflow:"1000"}))).toEqual({netCash:"1000.00",paybackMonths:"10.00"});
 expect(values(calculateBusiness("workingCapital",{inventory:"100",receivables:"50",payables:"200",cashBuffer:"20"}))).toEqual({workingCapitalResult:"-50.00",fundingEstimate:"-30.00"});
});
test("English and Hindi business calculator renders and clears stale result",async({page})=>{
 await page.goto("/en/processing-cost");
 const card=page.getByRole("heading",{name:"Contribution and break-even"}).locator("..");
 for(const [label,val] of [["Sale price per unit (INR)","100"],["Variable cost per unit (INR)","70"],["Period fixed cost (INR)","1000"],["Planned units sold","30"]])await card.getByLabel(label,{exact:true}).fill(val);
 await card.getByRole("button",{name:"Calculate",exact:true}).click();
 await expect(card.getByText("34.00 units",{exact:true})).toBeVisible();
 await card.getByLabel("Planned units sold",{exact:true}).fill("31");
 await expect(card.getByText("34.00 units",{exact:true})).toHaveCount(0);
 await page.goto("/hi/processing-cost");
 await expect(page.getByRole("heading",{name:"व्यवसाय योजना कैलकुलेटर"})).toBeVisible();
});
