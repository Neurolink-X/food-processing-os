import type { DiscoveryOption, DiscoverySector } from "./discovery-types";

export const discoveryOptions: readonly DiscoveryOption[] = [
  {
    key: "ingredients",
    title: {en:"Ingredients and bulk supply",hi:"सामग्री और थोक आपूर्ति"},
    description: {en:"Compare food ingredients, minimum quantities and supplier offers.",hi:"खाद्य सामग्री, न्यूनतम मात्रा और सप्लायर ऑफर तुलना करें।"},
    placeholder: {en:"e.g. turmeric, flour, mango pulp",hi:"जैसे हल्दी, आटा, आम का पल्प"},
    capabilities: ["ingredient_rfq"],
    directory: "/ingredients",
    account: "/account/rfqs",
    examples: [
      {en:"Spices",hi:"मसाले"},
      {en:"Seasonings",hi:"सीज़निंग"},
      {en:"Food colours",hi:"खाद्य रंग"},
      {en:"Flour",hi:"आटा"}
    ]
  },
  {
    key: "manufacturing",
    title: {en:"Food manufacturing",hi:"खाद्य निर्माण"},
    description: {en:"Find a production partner for your recipe or product.",hi:"अपनी रेसिपी या उत्पाद के लिए निर्माता खोजें।"},
    placeholder: {en:"Product, manufacturer or city",hi:"उत्पाद, निर्माता या शहर"},
    capabilities: ["contract"],
    directory: "/manufacturers",
    account: "/account/manufacturing",
    examples: [
      {en:"Snacks",hi:"स्नैक्स"},
      {en:"Beverages",hi:"पेय"},
      {en:"Chikki",hi:"चिक्की"},
      {en:"Contract manufacturing",hi:"अनुबंध निर्माण"}
    ]
  },
  {
    key: "private-label",
    title: {en:"Make products under your brand",hi:"अपने ब्रांड के उत्पाद बनवाएँ"},
    description: {en:"Explore manufacturers that publish private-label services.",hi:"प्राइवेट लेबल सेवा प्रकाशित करने वाले निर्माता खोजें।"},
    placeholder: {en:"Product, white-label partner or city",hi:"उत्पाद, निर्माता या शहर"},
    capabilities: ["private_label"],
    directory: "/manufacturers",
    account: "/account/manufacturing",
    examples: [
      {en:"Namkeen",hi:"नमकीन"},
      {en:"Snack packs",hi:"स्नैक पैक"},
      {en:"Private label",hi:"प्राइवेट लेबल"},
      {en:"Delhi",hi:"दिल्ली"}
    ]
  },
  {
    key: "packaging",
    title: {en:"Food packaging",hi:"खाद्य पैकेजिंग"},
    description: {en:"Find packaging materials, printing and packing services.",hi:"पैकेजिंग सामग्री, प्रिंटिंग और पैकिंग सेवाएँ खोजें।"},
    placeholder: {en:"Pouch, label, film or supplier",hi:"पाउच, लेबल, फिल्म या सप्लायर"},
    capabilities: ["packaging"],
    directory: "/services",
    account: "/account/services",
    examples: [
      {en:"Pouches",hi:"पाउच"},
      {en:"Labels",hi:"लेबल"},
      {en:"Laminates",hi:"लैमिनेट"},
      {en:"Noida",hi:"नोएडा"}
    ]
  },
  {
    key: "laboratory",
    title: {en:"Food testing",hi:"खाद्य परीक्षण"},
    description: {en:"Find laboratories and compare published test scopes.",hi:"प्रयोगशालाएँ और उनके प्रकाशित परीक्षण दायरे तुलना करें।"},
    placeholder: {en:"Test, laboratory or city",hi:"परीक्षण, प्रयोगशाला या शहर"},
    capabilities: ["laboratory"],
    directory: "/services",
    account: "/account/services",
    examples: [
      {en:"Microbiology",hi:"माइक्रोबायोलॉजी"},
      {en:"Food testing",hi:"खाद्य परीक्षण"},
      {en:"Chemical testing",hi:"रासायनिक परीक्षण"},
      {en:"Sampling",hi:"नमूना परीक्षण"}
    ]
  },
  {
    key: "farm",
    title: {en:"Farm produce",hi:"कृषि उपज"},
    description: {en:"Find crops, collection locations and sourcing partners.",hi:"फसल, संग्रह स्थान और कृषि साझेदार खोजें।"},
    placeholder: {en:"Crop, produce or location",hi:"फसल, उपज या स्थान"},
    capabilities: ["agriculture","trade"],
    directory: "/harvest",
    account: "/account/sourcing",
    examples: [
      {en:"Vegetables",hi:"सब्जी"},
      {en:"Grain",hi:"अनाज"},
      {en:"Fruit",hi:"फल"},
      {en:"Farm sourcing",hi:"कृषि सोर्सिंग"}
    ]
  },
  {
    key: "retail",
    title: {en:"Food products for resale",hi:"बिक्री के लिए खाद्य उत्पाद"},
    description: {en:"Explore food packs and wholesale buying channels.",hi:"खाद्य पैक और थोक खरीद विकल्प देखें।"},
    placeholder: {en:"Product, seller or city",hi:"उत्पाद, विक्रेता या शहर"},
    capabilities: ["b2c","d2c"],
    directory: "/shop",
    account: "/account",
    examples: [
      {en:"Food",hi:"खाद्य"},
      {en:"Wholesale",hi:"थोक"},
      {en:"Kirana",hi:"किराना"},
      {en:"Grocery",hi:"किराना सामान"}
    ]
  }
];

export function enabledDiscoveryOptions(capabilities: readonly string[]) {
  return discoveryOptions.filter(option =>
    option.capabilities.some(capability => capabilities.includes(capability))
  );
}

export function directoryHref(
  locale: "en" | "hi",
  sector: DiscoverySector,
  term = ""
) {
  const option = discoveryOptions.find(item => item.key === sector);
  if (!option) return "/" + locale;
  const query = new URLSearchParams();
  if (term) query.set("q", term);
  if (sector === "packaging" || sector === "laboratory") query.set("kind",sector);
  if (sector === "private-label") query.set("kind","private_label");
  const suffix = query.toString();
  return "/" + locale + option.directory + (suffix ? "?" + suffix : "");
}
