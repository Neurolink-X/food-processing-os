import "server-only";
import {createClient} from "@supabase/supabase-js";
import {cleanSearch,matchSearch} from "../../../lib/discovery-search";
import type {DiscoverySector} from "../../../lib/discovery-types";

type Result = {
  id: string;
  title: string;
  provider: string;
  description: string;
  location?: string;
  price?: number;
  minimum?: number;
  href: string;
};

export type PartnerResults = {
  status: "ready" | "unavailable" | "directory";
  items: Result[];
};

const validId = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const safeText = (value: unknown) => typeof value === "string" ? value.slice(0,1500) : "";
const positive = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : undefined;
};

export async function discoverPartners(
  locale: "en" | "hi",
  sector: DiscoverySector,
  rawQuery: string
): Promise<PartnerResults> {
  const root = "/" + locale;
  const term = cleanSearch(rawQuery);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (sector === "retail") return {status:"directory",items:[]};
  if (!url || !key) return {status:"unavailable",items:[]};
  const client = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  try {
    if (sector === "ingredients") {
      const result = await client.rpc("filter_ingredient_offers",{
        term,
        page_number:1,
        category:null,
        min_price:null,
        max_price:null,
        max_moq:null,
        package_kg:null,
        attribute_code:null,
        min_attribute:null,
        max_attribute:null,
        sort_order:"relevance",
        target_master:null
      });
      if (result.error) return {status:"unavailable",items:[]};
      const rows = (result.data ?? []) as Record<string,unknown>[];
      return {
        status:"ready",
        items:rows.filter(row=>validId.test(safeText(row.id))).slice(0,12).map(row=>({
          id:safeText(row.id),
          title:safeText(row.name),
          provider:safeText(row.supplier_name),
          description:safeText(row.description),
          price:positive(row.price_inr_per_kg),
          minimum:positive(row.minimum_kg),
          href:root+"/account/rfqs?listing="+safeText(row.id)
        }))
      };
    }
    if (sector === "manufacturing" || sector === "private-label") {
      const result = await client.rpc("manufacturer_directory");
      if (result.error) return {status:"unavailable",items:[]};
      const rows = (result.data ?? []) as Record<string,unknown>[];
      return {
        status:"ready",
        items:rows.filter(row=>validId.test(safeText(row.id)) &&
          matchSearch(term,[safeText(row.name),safeText(row.city),safeText(row.region)]))
          .slice(0,12).map(row=>({
            id:safeText(row.id),
            title:safeText(row.name),
            provider:safeText(row.name),
            description:"",
            location:[safeText(row.city),safeText(row.region)].filter(Boolean).join(", "),
            href:root+"/account/manufacturing?"+new URLSearchParams({
              maker:safeText(row.id),
              kind:sector==="private-label"?"private_label":"contract"
            })
          }))
      };
    }
    if (sector === "packaging" || sector === "laboratory") {
      const result = await client.rpc("industry_service_directory",{service_kind:sector});
      if (result.error) return {status:"unavailable",items:[]};
      const rows = (result.data ?? []) as Record<string,unknown>[];
      return {
        status:"ready",
        items:rows.filter(row=>validId.test(safeText(row.id)) &&
          matchSearch(term,[safeText(row.title),safeText(row.scope),safeText(row.provider_name),safeText(row.city)]))
          .slice(0,12).map(row=>({
            id:safeText(row.id),
            title:safeText(row.title),
            provider:safeText(row.provider_name),
            description:safeText(row.scope),
            location:safeText(row.city),
            href:root+"/services/"+safeText(row.id)+"?kind="+sector
          }))
      };
    }
    const result = await client.rpc("discover_harvest",{crop_query:term});
    if (result.error) return {status:"unavailable",items:[]};
    const rows = (result.data ?? []) as Record<string,unknown>[];
    return {
      status:"ready",
      items:rows.filter(row=>validId.test(safeText(row.id))).slice(0,12).map(row=>({
        id:safeText(row.id),
        title:safeText(row.crop),
        provider:safeText(row.supplier_name),
        description:safeText(row.grade),
        location:safeText(row.collection_place),
        price:positive(row.indicative_inr_per_kg),
        href:root+"/account/sourcing?offer="+safeText(row.id)
      }))
    };
  } catch {
    return {status:"unavailable",items:[]};
  }
}
