export const costFields = ["rawKg", "yieldPercent", "rawPrice", "processing", "packaging", "salePrice"] as const;
type CostField = (typeof costFields)[number];

function parseScaled(value: string) {
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

function roundDivision(numerator: bigint, denominator: bigint): bigint {
  if (numerator < 0n) return -roundDivision(-numerator, denominator);
  return (numerator + denominator / 2n) / denominator;
}

export function estimateProcessingCost(fields: Record<CostField, string>) {
  const rawKg = parseScaled(fields.rawKg);
  const yieldPercent = parseScaled(fields.yieldPercent);
  const rawPrice = parseScaled(fields.rawPrice);
  const processing = parseScaled(fields.processing);
  const packaging = parseScaled(fields.packaging);
  const salePrice = parseScaled(fields.salePrice);
  if (rawKg === null || yieldPercent === null || rawPrice === null || processing === null || packaging === null ||
    salePrice === null || rawKg < 100n || yieldPercent < 100n || yieldPercent > 10000n || salePrice <= 0n) return null;

  const exactOutput = rawKg * yieldPercent;
  const rawCost = roundDivision(rawKg * rawPrice, 100n);
  const totalCost = rawCost + processing + packaging;
  const revenue = roundDivision(exactOutput * salePrice, 1000000n);
  const contribution = revenue - totalCost;

  return {
    outputKg: Number(roundDivision(exactOutput, 10000n)) / 100,
    rawCost: Number(rawCost) / 100,
    totalCost: Number(totalCost) / 100,
    costPerKg: Number(roundDivision(totalCost * 1000000n, exactOutput)) / 100,
    revenue: Number(revenue) / 100,
    contribution: Number(contribution) / 100,
  };
}
