// Decimal input, exact rational arithmetic, rounded only at the display boundary.
export type Calculator = "drying" | "landed" | "breakEven" | "capacity" | "payback" | "workingCapital";
export const calculators = {
  drying: ["raw", "initialMoisture", "finalMoisture", "dryLoss"],
  landed: ["quantity", "unitCost", "packaging", "freight", "duty", "other"],
  breakEven: ["salePrice", "variableCost", "fixedCost", "plannedUnits"],
  capacity: ["rate", "hours", "days", "utilisation", "yield"],
  payback: ["investment", "monthlyInflow", "monthlyOutflow"],
  workingCapital: ["inventory", "receivables", "payables", "cashBuffer"],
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
export type Metric = {key:string; value:string | null; unit:"kg"|"money"|"percent"|"units"|"months"};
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
      const goods=div(q*v("unitCost"),scale);
      const total=goods+v("packaging")+v("freight")+v("duty")+v("other");
      return [metric("goods",goods,"money"),metric("total",total,"money"),metric("landedPerKg",div(total*scale,q),"money")];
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
    case "workingCapital":
      return [metric("workingCapitalResult",v("inventory")+v("receivables")-v("payables"),"money"),metric("fundingEstimate",v("inventory")+v("receivables")-v("payables")+v("cashBuffer"),"money")];
  }
}
