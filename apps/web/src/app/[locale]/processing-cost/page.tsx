import { notFound } from "next/navigation";
import { ProcessingCostForm } from "../../../components/processing-cost-form";
import { isLocale } from "../../../locales/messages";

export default async function ProcessingCost({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <ProcessingCostForm locale={locale} />;
}
