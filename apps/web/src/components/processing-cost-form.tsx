"use client";

import { useState, type FormEvent } from "react";
import { costCopy } from "../locales/cost";
import type { Locale } from "../locales/messages";
import { costFields, estimateProcessingCost } from "../lib/processing-cost";

export function ProcessingCostForm({ locale }: { locale: Locale }) {
  const copy = costCopy[locale];
  const [result, setResult] = useState<ReturnType<typeof estimateProcessingCost> | undefined>(undefined);

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setResult(estimateProcessingCost({
      rawKg: String(form.get("rawKg") ?? ""),
      yieldPercent: String(form.get("yieldPercent") ?? ""),
      rawPrice: String(form.get("rawPrice") ?? ""),
      processing: String(form.get("processing") ?? ""),
      packaging: String(form.get("packaging") ?? ""),
      salePrice: String(form.get("salePrice") ?? ""),
    }));
  }

  const formatLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const money = new Intl.NumberFormat(formatLocale, { style: "currency", currency: "INR" });
  const amount = new Intl.NumberFormat(formatLocale, { maximumFractionDigits: 2 });
  const minimum = { rawKg: 1, yieldPercent: 1, rawPrice: 0, processing: 0, packaging: 0, salePrice: 0.01 };

  return (
    <main className="mx-auto grid max-w-3xl gap-5 px-6 py-12">
      <h1 className="text-3xl font-semibold">{copy.title}</h1>
      <p>{copy.intro}</p>
      <form method="post" onSubmit={calculate} onChange={()=>setResult(undefined)} className="grid gap-4 rounded-lg border border-[var(--border)] p-4 sm:grid-cols-2">
        {costFields.map((field) => (
          <label className="grid gap-2" key={field}>{copy[field]}
            <input className="account-input" name={field} type="number" step="0.01" min={minimum[field]}
              max={field === "yieldPercent" ? 100 : 999999.99} required />
          </label>
        ))}
        <button type="submit" className="language-link w-fit font-semibold">{copy.calculate}</button>
      </form>
      {result === null && <p role="alert">{copy.invalid}</p>}
      {result && (
        <dl aria-live="polite" className="grid gap-4 rounded-lg border border-[var(--border)] p-4 sm:grid-cols-2">
          <div><dt>{copy.output}</dt><dd className="font-semibold">{amount.format(result.outputKg)} kg</dd></div>
          {(["rawCost", "totalCost", "costPerKg", "revenue", "contribution"] as const).map((field) => (
            <div key={field}><dt>{copy[field]}</dt><dd className="font-semibold">{money.format(result[field])}</dd></div>
          ))}
        </dl>
      )}
      <p className="text-sm">{copy.assumptions}</p>
    </main>
  );
}
