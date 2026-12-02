export const locales = ["en", "hi"] as const;
export type Locale = (typeof locales)[number];

export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

export const messages = {
  en: {
    brand: "Food Processing OS",
    title: "From ingredient sourcing to food manufacturing",
    description: "An India-first platform for food procurement, production, quality and trade.",
    status: "The marketplace is being built.",
    languages: "Language",
  },
  hi: {
    brand: "फूड प्रोसेसिंग ओएस",
    title: "खाद्य सामग्री की खरीद से उत्पादन तक",
    description: "खाद्य खरीद, उत्पादन, गुणवत्ता और व्यापार के लिए भारत-केंद्रित मंच।",
    status: "मार्केटप्लेस अभी विकसित किया जा रहा है।",
    languages: "भाषा",
  },
} satisfies Record<Locale, Record<string, string>>;
