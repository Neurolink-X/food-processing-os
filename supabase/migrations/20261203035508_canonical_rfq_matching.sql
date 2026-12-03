-- Match linked ingredients by canonical identity; preserve legacy matching only when both offers are unlinked.
create or replace function food_identity.alternative_ingredient_suppliers(anchor_listing uuid)
returns table (id uuid, supplier_name text, minimum_kg numeric, price_inr_per_kg numeric)
language sql stable security definer set search_path = ''
as $$
  select alternative.id, alternative.legal_name, alternative.minimum_kg, alternative.price_inr_per_kg from (
    select distinct on (listing.organisation_id) listing.id, profile.legal_name, listing.minimum_kg, listing.price_inr_per_kg
    from public.ingredient_listings as anchor
    join public.ingredient_listings as listing on ((anchor.master_ingredient_id is not null and listing.master_ingredient_id=anchor.master_ingredient_id) or (anchor.master_ingredient_id is null and listing.master_ingredient_id is null and lower(btrim(listing.name))=lower(btrim(anchor.name))))
      and listing.organisation_id <> anchor.organisation_id
    join public.organisation_business_profiles as profile on profile.organisation_id = listing.organisation_id
    where anchor.id = anchor_listing and anchor.published and food_identity.supplier_is_eligible(anchor.organisation_id)
      and listing.published and food_identity.supplier_is_eligible(listing.organisation_id)
    order by listing.organisation_id, listing.price_inr_per_kg, listing.id
  ) as alternative
  order by alternative.price_inr_per_kg, alternative.id limit 20
$$;
create or replace function food_identity.request_ingredient_quotes(
  request_key uuid, buyer uuid, listings uuid[], quantity numeric, city text, needed date, details text
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  listing uuid;
  new_request uuid;
  first_request uuid;
  anchor_name text;
  anchor_master uuid;
  valid_count integer;
begin
  perform food_identity.require_team_role(buyer, array['owner','manager']);
  if request_key is null or cardinality(listings) is null or cardinality(listings) not between 1 and 5
    or array_ndims(listings) <> 1 or array_position(listings, null::uuid) is not null then
    raise exception 'Select one to five listings' using errcode = '22023';
  end if;

  insert into public.ingredient_rfq_groups (id,buyer_id) values (request_key,buyer)
    on conflict (id) do nothing;
  if not found then
    select rfq.id into first_request from public.ingredient_rfq_groups as batch
    join public.ingredient_rfqs as rfq on rfq.group_id = batch.id
    where batch.id = request_key and batch.buyer_id = buyer and rfq.listing_id = listings[1]
      and rfq.quantity_kg = quantity and rfq.delivery_city = btrim(city) and rfq.needed_by = needed
      and rfq.requirements = btrim(details);
    if first_request is null or (
      select array_agg(rfq.listing_id order by rfq.listing_id)
      from public.ingredient_rfqs as rfq where rfq.group_id = request_key
    ) is distinct from (select array_agg(item order by item) from unnest(listings) as item) then
      raise exception 'The request key is already in use' using errcode = '22023';
    end if;
    return first_request;
  end if;

  perform 1 from public.organisations as org where org.id = buyer or org.id in (
    select offer.organisation_id from public.ingredient_listings as offer where offer.id = any(listings)
  ) order by org.id for update;
  select lower(btrim(name)), master_ingredient_id into anchor_name,anchor_master from public.ingredient_listings where id = listings[1];
  select count(distinct organisation_id) into valid_count from public.ingredient_listings
    where id = any(listings) and ((anchor_master is not null and master_ingredient_id=anchor_master) or (anchor_master is null and master_ingredient_id is null and lower(btrim(name))=anchor_name));
  if valid_count <> cardinality(listings) then
    raise exception 'Select matching ingredients from distinct suppliers' using errcode = '22023';
  end if;

  foreach listing in array listings loop
    new_request := food_identity.request_ingredient_quote(buyer,listing,quantity,city,needed,details);
    update public.ingredient_rfqs as rfq set group_id = request_key, supplier_name = profile.legal_name
    from public.organisation_business_profiles as profile
    where rfq.id = new_request and profile.organisation_id = rfq.supplier_id;
    first_request := coalesce(first_request,new_request);
  end loop;
  return first_request;
end;
$$;

