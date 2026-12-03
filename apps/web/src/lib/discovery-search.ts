import {publicBusinesses} from "./discovery-businesses";
import type {DiscoverySector,PublicBusiness} from "./discovery-types";

const aliases: Readonly<Record<string,readonly string[]>> = {
  spice: ["spices","मसाला","मसाले"],
  spices: ["spice","मसाला","मसाले"],
  pouch: ["pouches","पाउच"],
  pouches: ["pouch","पाउच"],
  snack: ["snacks","स्नैक","स्नैक्स","नमकीन"],
  snacks: ["snack","स्नैक","स्नैक्स","नमकीन"],
  lab: ["laboratory","प्रयोगशाला"],
  laboratory: ["lab","प्रयोगशाला"],
  vegetable: ["vegetables","सब्जी","सब्जियाँ"],
  vegetables: ["vegetable","सब्जी","सब्जियाँ"],
  fruit: ["fruits","फल"],
  fruits: ["fruit","फल"],
  grain: ["grains","अनाज"],
  grains: ["grain","अनाज"],
  packaging: ["packing","पैकिंग","पैकेजिंग"],
  wholesale: ["bulk","थोक"],
  manufacture: ["manufacturing","manufacturer","निर्माण"],
  manufacturing: ["manufacture","manufacturer","निर्माण"],
  testing: ["test","परीक्षण"]
};

export function cleanSearch(value: unknown): string {
  return typeof value === "string"
    ? value.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g," ").trim().replace(/\s+/g," ").slice(0,120)
    : "";
}

export function tokens(value: string): string[] {
  return [...new Set(cleanSearch(value).toLocaleLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean))].slice(0,12);
}

function equivalentWords(word: string) {
  const direct = aliases[word] ?? [];
  const reverse = Object.entries(aliases)
    .filter(([,values]) => values.includes(word))
    .flatMap(([key,values]) => [key,...values]);
  return [...new Set([word,...direct,...reverse])];
}

export function matchSearch(query: string, fields: readonly string[]) {
  const words = tokens(query);
  if (!words.length) return true;
  const haystack = fields.map(value => typeof value === "string" ? value.normalize("NFKC").toLocaleLowerCase().slice(0,2000) : "").join(" ");
  return words.every(word => equivalentWords(word).some(alias => haystack.includes(alias)));
}

export function sectorMatches(item: PublicBusiness, sector: DiscoverySector) {
  if (item.sector === sector) return true;
  // These are explicitly described on the businesses' public sources.
  if (sector === "private-label" && item.sector === "manufacturing") {
    return ["hindustan","rochiram","shri"].includes(item.id);
  }
  if (sector === "manufacturing" && item.sector === "private-label") {
    return ["clarion","unispec","wiola","bharat"].includes(item.id);
  }
  return false;
}

export function searchPublicBusinesses(sector: DiscoverySector, query: string) {
  const term = cleanSearch(query);
  return publicBusinesses.filter(item => sectorMatches(item,sector) && matchSearch(term,[
    item.name,
    item.location,
    item.summary.en,
    item.summary.hi,
    ...item.keywords
  ]));
}

export function getPublicBusiness(id: string) {
  return publicBusinesses.find(item => item.id === id);
}

export function businessSourceLinks(sector: DiscoverySector) {
  const indiaMart: Record<DiscoverySector,string> = {
    ingredients:"https://dir.indiamart.com/impcat/food-ingredients.html",
    manufacturing:"https://dir.indiamart.com/impcat/contract-manufacturing-services.html",
    "private-label":"https://dir.indiamart.com/impcat/private-labeling-services.html",
    packaging:"https://dir.indiamart.com/impcat/food-packaging-services.html",
    laboratory:"https://dir.indiamart.com/impcat/food-and-pharma-testing.html",
    farm:"https://www.indiamart.com/",
    retail:"https://www.indiamart.com/"
  };
  return [
    {name:"IndiaMART",url:indiaMart[sector]},
    ...(sector==="laboratory"
      ? [{name:"FSSAI laboratory directory",url:"https://www.fssai.gov.in/food-testing/food-laboratories"}]
      : [{name:"FSSAI business search",url:"https://foscos.fssai.gov.in/advance-fbo-search"}]),
    {name:"APEDA exporter directory",url:"https://apeda.gov.in/exporter-directory"}
  ];
}
