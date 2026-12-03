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

test("raw requirement, packaging, costs and channel margins",()=>{
 expect(values(calculateBusiness("rawRequirement",{targetOutput:"100",yield:"30"}))).toEqual({rawNeeded:"333.34",expectedLoss:"233.34"});
 expect(values(calculateBusiness("packagingCost",{quantity:"10.1",packWeight:"0.25",packCost:"2",sparePercent:"5",setup:"20"}))).toEqual({packUnits:"41.00",purchaseUnits:"44.00",packTotal:"108.00"});
 expect(values(calculateBusiness("labourEnergy",{workers:"4",hours:"8",hourlyWage:"100",energyKwh:"25",energyRate:"8",fuel:"300"}))).toEqual({labourTotal:"3200.00",energyTotal:"200.00",total:"3700.00"});
 expect(values(calculateBusiness("channelPricing",{unitCost:"60",producerMargin:"25",distributorMargin:"20",retailerMargin:"20"}))).toEqual({wholesalePrice:"80.00",distributorPrice:"100.00",retailPrice:"125.00"});
 expect(calculateBusiness("channelPricing",{unitCost:"60",producerMargin:"100",distributorMargin:"20",retailerMargin:"20"})).toBeNull();
});
test("export and ROI use explicit assumptions; small landed quantities preserve precision",()=>{
 expect(values(calculateBusiness("exportPricing",{quantity:"10",unitCost:"60",packaging:"100",freight:"100",duty:"0",other:"0",targetMargin:"20",fxRate:"80"}))).toEqual({total:"800.00",exportTotal:"1000.00",exportPerKg:"100.00",foreignTotal:"12.50"});
 expect(values(calculateBusiness("roi",{investment:"10000",annualRevenue:"8000",annualCosts:"5000",annualTax:"500"}))).toEqual({annualNet:"2500.00",annualRoi:"25.00"});
 expect(values(calculateBusiness("landed",{quantity:"0.01",unitCost:"0.49",packaging:"0",freight:"0",duty:"0",other:"0"})).landedPerKg).toBe("0.49");
});
test("compare and clear two scenarios without stale current output",async({page})=>{
 await page.goto("/en/processing-cost");
 const card=page.getByRole("heading",{name:"Raw material requirement"}).locator("..");
 await card.getByLabel("Target finished output (kg)").fill("100");
 await card.getByLabel("Saleable yield (%)").fill("25");
 await card.getByRole("button",{name:"Calculate",exact:true}).click();
 await card.getByRole("button",{name:"Save comparison scenario"}).click();
 await card.getByLabel("Saleable yield (%)").fill("50");
 await card.getByRole("button",{name:"Calculate",exact:true}).click();
 await card.getByRole("combobox").selectOption("2");
 await card.getByRole("button",{name:"Save comparison scenario"}).click();
 await expect(card.getByRole("heading",{name:"Realistic",exact:true})).toBeVisible();
 await expect(card.getByRole("heading",{name:"Optimistic",exact:true})).toBeVisible();
 await card.getByRole("button",{name:"Clear comparison"}).click();
 await expect(card.getByRole("heading",{name:"Realistic",exact:true})).toHaveCount(0);
});

test("each channel price preserves margin after previous stage rounds to paise",()=>{
 expect(values(calculateBusiness("channelPricing",{unitCost:"0.01",producerMargin:"1",distributorMargin:"1",retailerMargin:"1"}))).toEqual({wholesalePrice:"0.02",distributorPrice:"0.03",retailPrice:"0.04"});
});

test("processing unit cost accounts for saleable yield and preserves minimum target margin",()=>{
 expect(values(calculateBusiness("unitEconomics",{raw:"100",unitCost:"20",yield:"40",processingExpense:"500",packaging:"100",other:"200",targetMargin:"20"}))).toEqual({output:"40.00",batchCost:"2800.00",productionPerKg:"70.00",targetPerKg:"87.50"});
 expect(calculateBusiness("unitEconomics",{raw:"100",unitCost:"20",yield:"0",processingExpense:"500",packaging:"100",other:"200",targetMargin:"20"})).toBeNull();
});
test("freight estimate uses higher actual or volumetric weight and validates cartons",()=>{
 const fields={cartons:"2",lengthCm:"50",widthCm:"40",heightCm:"30",actualWeight:"20",volumetricDivisor:"5000",freightRate:"10",other:"50"};
 expect(values(calculateBusiness("freightEstimate",fields))).toEqual({shipmentVolume:"0.12",volumetricWeight:"24.00",chargeableWeight:"24.00",freightTotal:"290.00"});
 expect(values(calculateBusiness("freightEstimate",{...fields,actualWeight:"30"})).freightTotal).toBe("350.00");
 expect(calculateBusiness("freightEstimate",{...fields,cartons:"1.5"})).toBeNull();
 expect(calculateBusiness("freightEstimate",{...fields,volumetricDivisor:"0"})).toBeNull();
});
