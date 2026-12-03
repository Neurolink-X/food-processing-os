// Decimal input, exact rational arithmetic, rounded only at the display boundary.
export type Calculator = "drying" | "landed" | "breakEven" | "capacity" | "payback" | "workingCapital" | "rawRequirement" | "packagingCost" | "labourEnergy" | "channelPricing" | "exportPricing" | "roi" | "unitEconomics" | "freightEstimate";
export const calculators = {
  drying: ["raw", "initialMoisture", "finalMoisture", "dryLoss"],
  landed: ["quantity", "unitCost", "packaging", "freight", "duty", "other"],
  breakEven: ["salePrice", "variableCost", "fixedCost", "plannedUnits"],
  capacity: ["rate", "hours", "days", "utilisation", "yield"],
  payback: ["investment", "monthlyInflow", "monthlyOutflow"],
  workingCapital: ["inventory", "receivables", "payables", "cashBuffer"],
  rawRequirement: ["targetOutput", "yield"],
  packagingCost: ["quantity", "packWeight", "packCost", "sparePercent", "setup"],
  labourEnergy: ["workers", "hours", "hourlyWage", "energyKwh", "energyRate", "fuel"],
  channelPricing: ["unitCost", "producerMargin", "distributorMargin", "retailerMargin"],
  exportPricing: ["quantity", "unitCost", "packaging", "freight", "duty", "other", "targetMargin", "fxRate"],
  roi: ["investment", "annualRevenue", "annualCosts", "annualTax"],
  unitEconomics: ["raw", "unitCost", "yield", "processingExpense", "packaging", "other", "targetMargin"],
  freightEstimate: ["cartons", "lengthCm", "widthCm", "heightCm", "actualWeight", "volumetricDivisor", "freightRate", "other"],
} as const;
type Field = typeof calculators[Calculator][number];
type Values = Partial<Record<Field, string>>;
const scale = 100n;
function parse(s: string | undefined): bigint | null {
  if (s === undefined || !/^\d{1,9}(?:\.\d{1,2})?$/.test(s.trim())) return null;
  const [whole, frac = ""] = s.trim().split(".");
  return BigInt(whole) * scale + BigInt(frac.padEnd(2, "0"));
}
function div(n: bigint, d: bigint): bigint {
  if (d <= 0n) throw new Error("Invalid divisor");
  return n < 0n ? -div(-n,d) : (n + d/2n)/d;
}
function decimal(n: bigint): string {
  const absolute = n < 0n ? -n : n;
  return (n < 0n ? "-" : "") + absolute/scale + "." + (absolute%scale).toString().padStart(2,"0");
}
export type Metric = {key:string; value:string | null; unit:"kg"|"money"|"percent"|"units"|"months"|"foreign"|"cubicMetres"};
const metric = (key:string, n:bigint|null, unit:Metric["unit"]):Metric => ({key,value:n===null?null:decimal(n),unit});
export function calculateBusiness(kind: Calculator, fields: Values): Metric[] | null {
  const values = new Map<Field,bigint>();
  for (const key of calculators[kind]) {
    const value = parse(fields[key]);
    if (value === null) return null;
    values.set(key,value);
  }
  const v = (key:Field) => values.get(key)!;
  const pct = 10000n;
  switch(kind) {
    case "drying": {
      const raw=v("raw"), initial=v("initialMoisture"), final=v("finalMoisture"), loss=v("dryLoss");
      if(raw<=0n || initial>=pct || final>=pct || final>initial || loss>=pct) return null;
      // Dry-solids balance, then remove the entered proportion of initial dry solids.
      const output = div(raw*(pct-initial)*(pct-loss),pct*(pct-final));
      return [metric("output",output,"kg"),metric("massLoss",raw-output,"kg"),metric("yieldResult",div(raw*(pct-initial)*(pct-loss),raw*(pct-final)),"percent")];
    }
    case "landed": {
      const q=v("quantity"); if(q<=0n)return null;
      const goods=q*v("unitCost");
      const exactTotal=goods+(v("packaging")+v("freight")+v("duty")+v("other"))*scale;
      return [metric("goods",div(goods,scale),"money"),metric("total",div(exactTotal,scale),"money"),metric("landedPerKg",div(exactTotal,q),"money")];
    }
    case "breakEven": {
      const price=v("salePrice"), variable=v("variableCost"), fixed=v("fixedCost"), units=v("plannedUnits");
      if(price<=0n || units%scale!==0n)return null;
      const contribution=price-variable;
      const profit=div(contribution*units,scale)-fixed;
      const breakEven=contribution>0n?((fixed+contribution-1n)/contribution)*scale:null;
      return [metric("unitContribution",contribution,"money"),metric("contributionPercent",div(contribution*pct,price),"percent"),metric("breakEvenUnits",breakEven,"units"),metric("operatingEstimate",profit,"money")];
    }
    case "capacity": {
      const rate=v("rate"), hours=v("hours"),days=v("days"),u=v("utilisation"),y=v("yield");
      if(rate<=0n||hours>2400n||days>3100n||days%scale!==0n||u>pct||y>pct)return null;
      const theoretical=rate*hours*days;
      return [metric("theoretical",div(theoretical,scale*scale),"kg"),metric("output",div(theoretical*u*y,scale*scale*pct*pct),"kg")];
    }
    case "payback": {
      const investment=v("investment"),net=v("monthlyInflow")-v("monthlyOutflow");
      if(investment<=0n)return null;
      return [metric("netCash",net,"money"),metric("paybackMonths",net>0n?div(investment*scale,net):null,"months")];
    }
    case "rawRequirement": {
      const target=v("targetOutput"), y=v("yield");
      if(target<=0n||y<=0n||y>pct)return null;
      const required=(target*pct+y-1n)/y;
      return [metric("rawNeeded",required,"kg"),metric("expectedLoss",required-target,"kg")];
    }
    case "packagingCost": {
      const q=v("quantity"),size=v("packWeight"),spare=v("sparePercent");
      if(q<=0n||size<=0n||spare>pct)return null;
      const units=(q+size-1n)/size;
      const purchase=(units*(pct+spare)+pct-1n)/pct;
      return [metric("packUnits",units*scale,"units"),metric("purchaseUnits",purchase*scale,"units"),metric("packTotal",purchase*v("packCost")+v("setup"),"money")];
    }
    case "labourEnergy": {
      const workers=v("workers");if(workers%scale!==0n||v("hours")>2400n)return null;
      const labour=workers*v("hours")*v("hourlyWage");
      const electricity=v("energyKwh")*v("energyRate")*scale;
      return [metric("labourTotal",div(labour,scale*scale),"money"),metric("energyTotal",div(electricity,scale*scale),"money"),metric("total",div(labour+electricity+v("fuel")*scale*scale,scale*scale),"money")];
    }
    case "channelPricing": {
      const margins=[v("producerMargin"),v("distributorMargin"),v("retailerMargin")];
      if(v("unitCost")<=0n||margins.some(m=>m>=pct))return null;
      let price=v("unitCost");
      const prices=margins.map(m=>{const denominator=pct-m;price=(price*pct+denominator-1n)/denominator;return price;});
      return [metric("wholesalePrice",prices[0],"money"),metric("distributorPrice",prices[1],"money"),metric("retailPrice",prices[2],"money")];
    }
    case "exportPricing": {
      const q=v("quantity"),margin=v("targetMargin"),fx=v("fxRate");
      if(q<=0n||margin>=pct||fx<=0n)return null;
      const total=q*v("unitCost")+(v("packaging")+v("freight")+v("duty")+v("other"))*scale;
      const n=total*pct,d=scale*(pct-margin);
      return [metric("total",div(total,scale),"money"),metric("exportTotal", (n+d-1n)/d,"money"),metric("exportPerKg", (n*scale+d*q-1n)/(d*q),"money"),metric("foreignTotal",(n*scale+d*fx-1n)/(d*fx),"foreign")];
    }
    case "roi": {
      const investment=v("investment"),net=v("annualRevenue")-v("annualCosts")-v("annualTax");
      if(investment<=0n)return null;
      return [metric("annualNet",net,"money"),metric("annualRoi",div(net*pct,investment),"percent")];
    }
    case "unitEconomics": {
      const raw=v("raw"), y=v("yield"), margin=v("targetMargin");
      if(raw<=0n||y<=0n||y>pct||margin>=pct)return null;
      const total=raw*v("unitCost")+(v("processingExpense")+v("packaging")+v("other"))*scale;
      const output=raw*y; // exact output numerator; do not divide rounded displayed output
      const costNumerator=total*pct;
      const costDenominator=output;
      const targetNumerator=costNumerator*pct;
      const targetDenominator=costDenominator*(pct-margin);
      return [metric("output",div(output,pct),"kg"),metric("batchCost",div(total,scale),"money"),metric("productionPerKg",div(costNumerator,costDenominator),"money"),metric("targetPerKg",(targetNumerator+targetDenominator-1n)/targetDenominator,"money")];
    }
    case "freightEstimate": {
      const cartons=v("cartons"),l=v("lengthCm"),w=v("widthCm"),h=v("heightCm"),actual=v("actualWeight"),factor=v("volumetricDivisor");
      if(cartons<=0n||cartons%scale!==0n||l<=0n||w<=0n||h<=0n||actual<=0n||factor<=0n)return null;
      const volume=cartons*l*w*h;
      const denominator=scale*scale*factor;
      const volumetric=(volume+denominator-1n)/denominator; // kg to 0.01, upward
      const chargeable=actual>volumetric?actual:volumetric;
      const total=chargeable*v("freightRate");
      return [metric("shipmentVolume",div(volume,scale*scale*scale*1000000n),"cubicMetres"),metric("volumetricWeight",volumetric,"kg"),metric("chargeableWeight",chargeable,"kg"),metric("freightTotal",(total+scale-1n)/scale+v("other"),"money")];
    }
    case "workingCapital":
      return [metric("workingCapitalResult",v("inventory")+v("receivables")-v("payables"),"money"),metric("fundingEstimate",v("inventory")+v("receivables")-v("payables")+v("cashBuffer"),"money")];
  }
}
