create function food_identity.search_ingredients(term text, page_number integer, target_listing uuid default null)
returns table (id uuid, name text, description text, minimum_kg numeric, price_inr_per_kg numeric, supplier_name text)
language sql stable security definer set search_path = ''
as $$
  select listing.id, listing.name, listing.description, listing.minimum_kg,
    listing.price_inr_per_kg, profile.legal_name
  from public.ingredient_listings as listing
  join public.organisation_business_profiles as profile on profile.organisation_id = listing.organisation_id
  where listing.published and food_identity.supplier_is_eligible(listing.organisation_id)
    and char_length(coalesce(term, '')) <= 120
    and (target_listing is null or listing.id = target_listing)
    and (coalesce(btrim(term), '') = '' or strpos(lower(listing.name || ' ' || listing.description || ' ' || profile.legal_name), lower(btrim(term))) > 0)
  order by listing.created_at desc, listing.id
  limit 21 offset (least(greatest(coalesce(page_number, 1), 1), 1000) - 1) * 20
$$;
create function public.search_ingredients(term text, page_number integer, target_listing uuid default null)
returns table (id uuid, name text, description text, minimum_kg numeric, price_inr_per_kg numeric, supplier_name text)
language sql stable set search_path = '' as $$ select * from food_identity.search_ingredients(term, page_number, target_listing) $$;
revoke all on function food_identity.search_ingredients(text,integer,uuid), public.search_ingredients(text,integer,uuid) from public, anon, authenticated;
grant execute on function food_identity.search_ingredients(text,integer,uuid), public.search_ingredients(text,integer,uuid) to anon, authenticated;

create table public.ingredient_rfqs (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.organisations(id),
  supplier_id uuid not null references public.organisations(id),
  listing_id uuid not null references public.ingredient_listings(id),
  ingredient_name text not null,
  quantity_kg numeric(12,3) not null check (quantity_kg > 0),
  delivery_city text not null check (char_length(delivery_city) between 2 and 80),
  needed_by date not null check (isfinite(needed_by)),
  requirements text not null check (char_length(requirements) between 5 and 1000),
  status text not null default 'open' check (status in ('open','accepted','closed')),
  accepted_revision integer,
  created_at timestamptz not null default now(),
  check (buyer_id <> supplier_id),
  check ((status = 'accepted') = (accepted_revision is not null))
);
create index ingredient_rfqs_buyer_idx on public.ingredient_rfqs (buyer_id, created_at desc);
create index ingredient_rfqs_supplier_idx on public.ingredient_rfqs (supplier_id, created_at desc);
create index ingredient_rfqs_listing_idx on public.ingredient_rfqs (listing_id);

create table public.ingredient_quote_revisions (
  rfq_id uuid not null references public.ingredient_rfqs(id),
  revision integer not null check (revision > 0),
  item_price_inr_per_kg numeric(12,2) not null check (item_price_inr_per_kg > 0),
  freight_inr numeric(12,2) not null check (freight_inr >= 0),
  tax_inr numeric(12,2) not null check (tax_inr >= 0),
  landed_total_inr numeric(24,2) not null check (landed_total_inr > 0),
  valid_through date not null check (isfinite(valid_through)),
  terms text not null check (char_length(terms) between 3 and 1000),
  created_at timestamptz not null default now(),
  primary key (rfq_id, revision)
);
alter table public.ingredient_rfqs add constraint ingredient_rfqs_quote_fk
  foreign key (id, accepted_revision) references public.ingredient_quote_revisions(rfq_id, revision);

alter table public.ingredient_rfqs enable row level security;
alter table public.ingredient_quote_revisions enable row level security;
revoke all on public.ingredient_rfqs, public.ingredient_quote_revisions from public, anon, authenticated;
grant select on public.ingredient_rfqs, public.ingredient_quote_revisions to authenticated;
create policy rfq_participant_read on public.ingredient_rfqs for select to authenticated using (
  (select food_identity.verified_actor_email()) is not null and exists (
    select 1 from public.organisation_memberships as member where member.organisation_id in (buyer_id, supplier_id)
  )
);
create policy quote_participant_read on public.ingredient_quote_revisions for select to authenticated using (
  exists (select 1 from public.ingredient_rfqs as rfq where rfq.id = rfq_id)
);

create function food_identity.request_ingredient_quote(buyer uuid, listing uuid, quantity numeric, city text, needed date, details text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare item public.ingredient_listings%rowtype; new_id uuid;
begin
  perform food_identity.require_team_role(buyer, array['owner','manager']);
  select * into item from public.ingredient_listings where id = listing;
  if not found or item.organisation_id = buyer then
    raise exception 'Listing unavailable' using errcode = '55000';
  end if;
  perform 1 from public.organisations where id in (buyer, item.organisation_id) order by id for update;
  perform food_identity.require_team_role(buyer, array['owner','manager']);
  select * into item from public.ingredient_listings where id = listing;
  if not item.published or not food_identity.supplier_is_eligible(item.organisation_id) then
    raise exception 'Listing unavailable' using errcode = '55000';
  end if;
  if quantity is null or quantity < item.minimum_kg or quantity >= 1000000000 or quantity <> round(quantity,3)
    or needed is null or not isfinite(needed) or needed < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Check minimum quantity and delivery date' using errcode = '22023';
  end if;
  insert into public.ingredient_rfqs (buyer_id,supplier_id,listing_id,ingredient_name,quantity_kg,delivery_city,needed_by,requirements)
  values (buyer,item.organisation_id,item.id,item.name,quantity,btrim(city),needed,btrim(details))
  returning id into new_id;
  return new_id;
end;
$$;

create function food_identity.quote_ingredient_request(request_id uuid, unit_price numeric, freight numeric, tax numeric, expiry date, quote_terms text)
returns integer language plpgsql security definer set search_path = ''
as $$
declare request public.ingredient_rfqs%rowtype; next_revision integer;
begin
  select * into request from public.ingredient_rfqs where id = request_id for update;
  perform 1 from public.organisations where id = request.supplier_id for update;
  perform food_identity.require_team_role(request.supplier_id, array['owner','manager']);
  if request.status <> 'open' or request.needed_by < (now() at time zone 'Asia/Kolkata')::date
    or not food_identity.supplier_is_eligible(request.supplier_id) then
    raise exception 'Request unavailable' using errcode = '55000';
  end if;
  if unit_price is null or freight is null or tax is null or unit_price <= 0 or freight < 0 or tax < 0
    or greatest(unit_price, freight, tax) >= 10000000000
    or unit_price <> round(unit_price,2) or freight <> round(freight,2) or tax <> round(tax,2)
    or expiry is null or not isfinite(expiry) or expiry < (now() at time zone 'Asia/Kolkata')::date or expiry > request.needed_by then
    raise exception 'Invalid quote amount or validity' using errcode = '22023';
  end if;
  select coalesce(max(revision),0) + 1 into next_revision from public.ingredient_quote_revisions where rfq_id = request_id;
  insert into public.ingredient_quote_revisions (rfq_id,revision,item_price_inr_per_kg,freight_inr,tax_inr,landed_total_inr,valid_through,terms)
  values (request_id,next_revision,unit_price,freight,tax,round(unit_price * request.quantity_kg,2) + freight + tax,expiry,btrim(quote_terms));
  return next_revision;
end;
$$;

create function food_identity.finish_ingredient_request(request_id uuid, chosen_revision integer)
returns void language plpgsql security definer set search_path = ''
as $$
declare request public.ingredient_rfqs%rowtype; latest public.ingredient_quote_revisions%rowtype;
begin
  select * into request from public.ingredient_rfqs where id = request_id for update;
  perform food_identity.require_team_role(request.buyer_id, array['owner']);
  if (request.status = 'accepted' and request.accepted_revision = chosen_revision)
    or (request.status = 'closed' and chosen_revision is null) then return; end if;
  if request.status <> 'open' then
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
    raise exception 'Reload the current valid quote before accepting' using errcode = '55000';
  end if;
  update public.ingredient_rfqs set status = 'accepted', accepted_revision = chosen_revision where id = request_id;
end;
$$;

create function public.request_ingredient_quote(buyer uuid, listing uuid, quantity numeric, city text, needed date, details text)
returns uuid language sql set search_path = '' as $$ select food_identity.request_ingredient_quote(buyer, listing, quantity, city, needed, details) $$;
revoke all on function public.request_ingredient_quote(uuid,uuid,numeric,text,date,text), food_identity.request_ingredient_quote(uuid,uuid,numeric,text,date,text) from public, anon, authenticated;
grant execute on function public.request_ingredient_quote(uuid,uuid,numeric,text,date,text), food_identity.request_ingredient_quote(uuid,uuid,numeric,text,date,text) to authenticated;

create function public.quote_ingredient_request(request_id uuid, unit_price numeric, freight numeric, tax numeric, expiry date, quote_terms text)
returns integer language sql set search_path = '' as $$ select food_identity.quote_ingredient_request(request_id, unit_price, freight, tax, expiry, quote_terms) $$;
revoke all on function public.quote_ingredient_request(uuid,numeric,numeric,numeric,date,text), food_identity.quote_ingredient_request(uuid,numeric,numeric,numeric,date,text) from public, anon, authenticated;
grant execute on function public.quote_ingredient_request(uuid,numeric,numeric,numeric,date,text), food_identity.quote_ingredient_request(uuid,numeric,numeric,numeric,date,text) to authenticated;

create function public.finish_ingredient_request(request_id uuid, chosen_revision integer)
returns void language sql set search_path = '' as $$ select food_identity.finish_ingredient_request(request_id, chosen_revision) $$;
revoke all on function public.finish_ingredient_request(uuid,integer), food_identity.finish_ingredient_request(uuid,integer) from public, anon, authenticated;
grant execute on function public.finish_ingredient_request(uuid,integer), food_identity.finish_ingredient_request(uuid,integer) to authenticated;
