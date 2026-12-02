import { notFound } from "next/navigation";
import { isLocale, messages } from "../../locales/messages";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const copy = messages[locale];
  return (
    <main className="mx-auto max-w-5xl px-6 pb-16 pt-16 sm:pt-24">
      <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">{copy.title}</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed">{copy.description}</p>
      <p className="mt-8 text-sm font-medium text-[var(--muted)]">{copy.status}</p>
    </main>
  );
}
