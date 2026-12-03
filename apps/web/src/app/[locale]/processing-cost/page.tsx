import {PageEditorial} from "../../../components/page-editorial";
import { notFound } from "next/navigation";
import { BusinessCalculators } from "../../../components/business-calculators";
import { ProcessingCostForm } from "../../../components/processing-cost-form";
import { isLocale } from "../../../locales/messages";

export default async function ProcessingCost({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <><ProcessingCostForm locale={locale} /><BusinessCalculators locale={locale} /><div className="site-shell"><PageEditorial locale={locale} kind="cost"/></div></>;
}
