create function food_identity.direct_offer_detail(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select to_jsonb(x) from(
 select d.id,d.channel,d.pack_kg,d.unit_price::text,d.tax_per_pack::text,d.freight::text,d.city,d.lead_days,d.terms,d.revision,l.name,p.legal_name as supplier_name,round(d.pack_kg*d.unit_price,2)::text as pack_price
 from public.direct_food_offers d join public.ingredient_listings l on l.id=d.listing_id join public.organisation_business_profiles p on p.organisation_id=l.organisation_id cross join food_identity.business_mode_state m
 where d.id=target and d.active and l.published and food_identity.supplier_is_eligible(l.organisation_id) and d.channel=any(food_identity.mode_capabilities(m.mode)) and (d.channel<>'d2c' or p.business_type='manufacturer'))x
$$;
create function public.direct_offer_detail(target uuid) returns jsonb language sql stable set search_path='' as $$select food_identity.direct_offer_detail(target)$$;
revoke all on function public.direct_offer_detail(uuid),food_identity.direct_offer_detail(uuid) from public,anon,authenticated;
grant execute on function public.direct_offer_detail(uuid),food_identity.direct_offer_detail(uuid) to authenticated;
