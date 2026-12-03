create table public.ingredient_rfq_groups (
  id uuid primary key,
  buyer_id uuid not null references public.organisations(id),
  created_at timestamptz not null default now()
);
create index ingredient_rfq_groups_buyer_idx on public.ingredient_rfq_groups (buyer_id);

alter table public.ingredient_rfqs
  add column group_id uuid references public.ingredient_rfq_groups(id),
  add column supplier_name text;
create unique index ingredient_rfqs_group_supplier_idx
  on public.ingredient_rfqs (group_id, supplier_id);
create unique index ingredient_rfqs_group_winner_idx
  on public.ingredient_rfqs (group_id) where group_id is not null and status = 'accepted';

create table public.ingredient_purchase_orders (
  id uuid primary key default gen_random_uuid(),
  rfq_id uuid not null unique references public.ingredient_rfqs(id),
  group_id uuid unique references public.ingredient_rfq_groups(id),
  accepted_revision integer not null,
  buyer_id uuid not null references public.organisations(id),
  supplier_id uuid not null references public.organisations(id),
  buyer_name text not null,
  supplier_name text not null,
  ingredient_name text not null,
  quantity_kg numeric(12,3) not null check (quantity_kg > 0),
  delivery_city text not null,
  needed_by date not null,
  requirements text not null,
  item_price_inr_per_kg numeric(12,2) not null,
  freight_inr numeric(12,2) not null,
  tax_inr numeric(12,2) not null,
  landed_total_inr numeric(24,2) not null,
  terms text not null,
  issued_at timestamptz not null default now(),
  foreign key (rfq_id, accepted_revision) references public.ingredient_quote_revisions(rfq_id,revision),
  check (buyer_id <> supplier_id)
);
create index ingredient_purchase_orders_buyer_idx on public.ingredient_purchase_orders (buyer_id, issued_at desc);
create index ingredient_purchase_orders_supplier_idx on public.ingredient_purchase_orders (supplier_id, issued_at desc);

alter table public.ingredient_rfq_groups enable row level security;
alter table public.ingredient_purchase_orders enable row level security;
revoke all on public.ingredient_rfq_groups, public.ingredient_purchase_orders from public, anon, authenticated;
grant select on public.ingredient_rfq_groups, public.ingredient_purchase_orders to authenticated;

create policy ingredient_groups_buyer_read on public.ingredient_rfq_groups for select to authenticated using (
  (select food_identity.verified_actor_email()) is not null and
  exists (select 1 from public.organisation_memberships as member where member.organisation_id = buyer_id)
);
create policy ingredient_orders_participant_read on public.ingredient_purchase_orders for select to authenticated using (
  (select food_identity.verified_actor_email()) is not null and
  exists (select 1 from public.organisation_memberships as member where member.organisation_id in (buyer_id,supplier_id))
);

create index ingredient_listings_comparable_idx
  on public.ingredient_listings (lower(btrim(name)), organisation_id, price_inr_per_kg, id) where published;

create function food_identity.alternative_ingredient_suppliers(anchor_listing uuid)
returns table (id uuid, supplier_name text, minimum_kg numeric, price_inr_per_kg numeric)
language sql stable security definer set search_path = ''
as $$
  select alternative.id, alternative.legal_name, alternative.minimum_kg, alternative.price_inr_per_kg from (
    select distinct on (listing.organisation_id) listing.id, profile.legal_name, listing.minimum_kg, listing.price_inr_per_kg
    from public.ingredient_listings as anchor
    join public.ingredient_listings as listing on lower(btrim(listing.name)) = lower(btrim(anchor.name))
      and listing.organisation_id <> anchor.organisation_id
    join public.organisation_business_profiles as profile on profile.organisation_id = listing.organisation_id
    where anchor.id = anchor_listing and anchor.published and food_identity.supplier_is_eligible(anchor.organisation_id)
      and listing.published and food_identity.supplier_is_eligible(listing.organisation_id)
    order by listing.organisation_id, listing.price_inr_per_kg, listing.id
  ) as alternative
  order by alternative.price_inr_per_kg, alternative.id limit 20
$$;
create function public.alternative_ingredient_suppliers(anchor_listing uuid)
returns table (id uuid, supplier_name text, minimum_kg numeric, price_inr_per_kg numeric)
language sql stable set search_path = '' as $$ select * from food_identity.alternative_ingredient_suppliers(anchor_listing) $$;
revoke all on function public.alternative_ingredient_suppliers(uuid), food_identity.alternative_ingredient_suppliers(uuid) from public, anon, authenticated;
grant execute on function public.alternative_ingredient_suppliers(uuid), food_identity.alternative_ingredient_suppliers(uuid) to authenticated;

create function food_identity.request_ingredient_quotes(
  request_key uuid, buyer uuid, listings uuid[], quantity numeric, city text, needed date, details text
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  listing uuid;
  new_request uuid;
  first_request uuid;
  anchor_name text;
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
  select lower(btrim(name)) into anchor_name from public.ingredient_listings where id = listings[1];
  select count(distinct organisation_id) into valid_count from public.ingredient_listings
    where id = any(listings) and lower(btrim(name)) = anchor_name;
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

create function public.request_ingredient_quotes(
  request_key uuid, buyer uuid, listings uuid[], quantity numeric, city text, needed date, details text
)
returns uuid language sql set search_path = ''
as $$ select food_identity.request_ingredient_quotes(request_key,buyer,listings,quantity,city,needed,details) $$;
revoke all on function public.request_ingredient_quotes(uuid,uuid,uuid[],numeric,text,date,text),
  food_identity.request_ingredient_quotes(uuid,uuid,uuid[],numeric,text,date,text) from public, anon, authenticated;
grant execute on function public.request_ingredient_quotes(uuid,uuid,uuid[],numeric,text,date,text),
  food_identity.request_ingredient_quotes(uuid,uuid,uuid[],numeric,text,date,text) to authenticated;

create or replace function food_identity.finish_ingredient_request(request_id uuid, chosen_revision integer)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  request public.ingredient_rfqs%rowtype;
  latest public.ingredient_quote_revisions%rowtype;
  actor uuid;
begin
  select * into request from public.ingredient_rfqs where id = request_id;
  actor := food_identity.require_team_role(request.buyer_id, array['owner']);
  if request.group_id is null then
    perform 1 from public.ingredient_rfqs where id = request_id for update;
  else
    perform 1 from public.ingredient_rfq_groups where id = request.group_id for update;
    perform 1 from public.ingredient_rfqs where group_id = request.group_id order by id for update;
  end if;
  select * into request from public.ingredient_rfqs where id = request_id;

  if request.status = 'closed' and chosen_revision is null then return; end if;
  if request.status = 'accepted' and request.accepted_revision = chosen_revision
    and exists (select 1 from public.ingredient_purchase_orders where rfq_id = request_id) then return; end if;
  if request.status <> 'open' and not (
    request.status = 'accepted' and chosen_revision is not null and request.accepted_revision = chosen_revision
  ) then
    raise exception 'Request is no longer open' using errcode = '55000';
  end if;
  if chosen_revision is null then
    update public.ingredient_rfqs set status = 'closed' where id = request_id;
    return;
  end if;

  perform 1 from public.organisations where id = request.supplier_id for update;
  select * into latest from public.ingredient_quote_revisions where rfq_id = request_id order by revision desc limit 1;
  if not found or latest.revision <> chosen_revision or latest.valid_through < (now() at time zone 'Asia/Kolkata')::date
    or not food_identity.supplier_is_eligible(request.supplier_id) then
    raise exception 'Reload the current valid quote before ordering' using errcode = '55000';
  end if;
  insert into public.ingredient_purchase_orders (
    rfq_id, group_id, accepted_revision, buyer_id, supplier_id, buyer_name, supplier_name, ingredient_name,
    quantity_kg, delivery_city, needed_by, requirements, item_price_inr_per_kg, freight_inr, tax_inr, landed_total_inr, terms
  )
  select request.id, request.group_id, chosen_revision, request.buyer_id, request.supplier_id,
    buyer.name, supplier.legal_name, request.ingredient_name, request.quantity_kg, request.delivery_city,
    request.needed_by, request.requirements, latest.item_price_inr_per_kg, latest.freight_inr,
    latest.tax_inr, latest.landed_total_inr, latest.terms
  from public.organisations as buyer cross join public.organisation_business_profiles as supplier
  where buyer.id = request.buyer_id and supplier.organisation_id = request.supplier_id;
  if not found then raise exception 'Order parties unavailable' using errcode = '55000'; end if;
  update public.ingredient_rfqs set status = 'accepted', accepted_revision = chosen_revision where id = request_id;
  update public.ingredient_rfqs set status = 'closed' where group_id = request.group_id and id <> request_id and status = 'open';
  insert into public.organisation_audit_events (organisation_id,actor_id,event_type)
  values (request.buyer_id,actor,'ingredient.purchase_order_issued');
end;
$$;
