export type DiscoverySector =
  | "ingredients"
  | "manufacturing"
  | "private-label"
  | "packaging"
  | "laboratory"
  | "farm"
  | "retail";

export type LocalizedText = Readonly<{ en: string; hi: string }>;

export interface PublicBusiness {
  id: string;
  name: string;
  sector: DiscoverySector;
  location: string;
  summary: LocalizedText;
  sourceUrl: string;
  type: "manufacturer" | "laboratory" | "platform" | "wholesaler";
  keywords: readonly string[];
  questions: LocalizedText;
  reviewedOn: string;
  secondaryUrl?: string;
  contactUrl?: string;
  address?: string;
  phone?: string;
  email?: string;
  contactSource?: string;
  additionalSectors?: readonly DiscoverySector[];
}

export interface DiscoveryOption {
  key: DiscoverySector;
  title: LocalizedText;
  description: LocalizedText;
  placeholder: LocalizedText;
  capabilities: readonly string[];
  directory: string;
  account: string;
  examples: readonly LocalizedText[];
}
