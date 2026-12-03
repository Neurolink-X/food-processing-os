create table public.ingredient_samples (
  rfq_id uuid primary key references public.ingredient_rfqs(id),
  status text not null default 'requested' check (status in ('requested','dispatched','approved','rejected')),
  batch_reference text check (char_length(batch_reference) between 2 and 80),
  evaluation text check (char_length(evaluation) between 3 and 500),
  requested_at timestamptz not null default now(),
  dispatched_at timestamptz,
  evaluated_at timestamptz,
  check ((status = 'requested') = (batch_reference is null and dispatched_at is null)),
  check ((status in ('approved','rejected')) = (evaluation is not null and evaluated_at is not null))
);

create table public.ingredient_stock_lots (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.ingredient_listings(id),
  batch_reference text not null check (char_length(batch_reference) between 2 and 80),
  quantity_kg numeric(12,3) not null check (quantity_kg > 0),
  best_before date not null check (isfinite(best_before)),
  status text not null default 'hold' check (status in ('hold','available')),
  state_note text check (char_length(state_note) between 3 and 500),
  created_at timestamptz not null default now(),
  unique (listing_id,batch_reference)
);
create index ingredient_stock_fefo_idx on public.ingredient_stock_lots (listing_id,best_before,id) where status = 'available';

create table public.ingredient_stock_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.ingredient_purchase_orders(id),
  created_at timestamptz not null default now(),
  released_at timestamptz
);
create unique index ingredient_stock_one_active_idx on public.ingredient_stock_reservations (order_id) where released_at is null;
create index ingredient_stock_reservation_order_idx on public.ingredient_stock_reservations (order_id,created_at desc);

create table public.ingredient_stock_allocations (
  reservation_id uuid not null references public.ingredient_stock_reservations(id),
  lot_id uuid not null references public.ingredient_stock_lots(id),
  batch_reference text not null,
  best_before date not null,
  quantity_kg numeric(12,3) not null check (quantity_kg > 0),
  primary key (reservation_id,lot_id)
);
create index ingredient_stock_allocations_lot_idx on public.ingredient_stock_allocations (lot_id);

alter table public.ingredient_samples enable row level security;
alter table public.ingredient_stock_lots enable row level security;
alter table public.ingredient_stock_reservations enable row level security;
alter table public.ingredient_stock_allocations enable row level security;
revoke all on public.ingredient_samples, public.ingredient_stock_lots, public.ingredient_stock_reservations, public.ingredient_stock_allocations
from public, anon, authenticated;
grant select on public.ingredient_samples, public.ingredient_stock_lots, public.ingredient_stock_reservations, public.ingredient_stock_allocations
to authenticated;

create policy sample_participants on public.ingredient_samples for select to authenticated using (
  exists (select 1 from public.ingredient_rfqs as request where request.id = ingredient_samples.rfq_id)
);
create policy stock_lot_supplier on public.ingredient_stock_lots for select to authenticated using (
  exists (select 1 from public.ingredient_listings as listing where listing.id = ingredient_stock_lots.listing_id)
);
create policy stock_reservation_participants on public.ingredient_stock_reservations for select to authenticated using (
  exists (select 1 from public.ingredient_purchase_orders as purchase where purchase.id = ingredient_stock_reservations.order_id)
);
create policy stock_allocation_participants on public.ingredient_stock_allocations for select to authenticated using (
  exists (select 1 from public.ingredient_stock_reservations as reservation where reservation.id = ingredient_stock_allocations.reservation_id)
);

create function food_identity.require_approved_sample()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if exists (select 1 from public.ingredient_samples where rfq_id = new.rfq_id and status <> 'approved') then
    raise exception 'Approve the requested sample before issuing the purchase order' using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke all on function food_identity.require_approved_sample() from public, anon, authenticated;
create trigger require_approved_ingredient_sample
  before insert on public.ingredient_purchase_orders
  for each row execute function food_identity.require_approved_sample();

create function food_identity.advance_ingredient_sample(target_request uuid, transition text, detail text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  request public.ingredient_rfqs%rowtype;
  sample public.ingredient_samples%rowtype;
  actor uuid;
  org uuid;
begin
  select * into request from public.ingredient_rfqs where id = target_request for update;
  if transition = 'dispatched' then
    org := request.supplier_id;
    actor := food_identity.require_team_role(org,array['owner','manager']);
  else
    org := request.buyer_id;
    actor := food_identity.require_team_role(org,array['owner']);
  end if;
  if request.status <> 'open' then
    raise exception 'Sample request is no longer open' using errcode = '55000';
  end if;
  select * into sample from public.ingredient_samples where rfq_id = target_request;
  if transition = 'requested' and not found then
    insert into public.ingredient_samples (rfq_id) values (target_request);
  elsif transition = 'dispatched' and sample.status = 'requested' then
    if detail is null or char_length(btrim(detail)) not between 2 and 80 then
      raise exception 'Enter the dispatched batch reference' using errcode = '22023';
    end if;
    update public.ingredient_samples set status = transition, batch_reference = btrim(detail), dispatched_at = now()
      where rfq_id = target_request;
  elsif transition in ('approved','rejected') and sample.status = 'dispatched' then
    if detail is null or char_length(btrim(detail)) not between 3 and 500 then
      raise exception 'Enter a sample evaluation note' using errcode = '22023';
    end if;
    update public.ingredient_samples set status = transition, evaluation = btrim(detail), evaluated_at = now()
      where rfq_id = target_request;
  elsif sample.status = transition then
    return;
  else
    raise exception 'Sample transition unavailable' using errcode = '55000';
  end if;
  insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
    values (org,actor,'ingredient.sample_' || transition);
end;
$$;

create function food_identity.record_ingredient_lot(target_listing uuid, batch text, amount numeric, expiry date)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare org uuid; actor uuid; lot uuid; batch_name text := upper(btrim(batch));
begin
  select organisation_id into org from public.ingredient_listings where id = target_listing;
  perform 1 from public.organisations where id = org for update;
  actor := food_identity.require_team_role(org,array['owner','manager']);
  if amount is null or amount <= 0 or amount >= 1000000000 or amount <> round(amount,3)
    or expiry is null or not isfinite(expiry) or expiry < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Enter a valid quantity and best-before date' using errcode = '22023';
  end if;
  insert into public.ingredient_stock_lots (listing_id,batch_reference,quantity_kg,best_before)
    values (target_listing,batch_name,amount,expiry) on conflict (listing_id,batch_reference) do nothing returning id into lot;
  if lot is null then
    select id into lot from public.ingredient_stock_lots
      where listing_id = target_listing and batch_reference = batch_name and quantity_kg = amount and best_before = expiry;
    if lot is null then raise exception 'The batch reference is already in use' using errcode = '22023'; end if;
    return lot;
  end if;
  insert into public.organisation_audit_events (organisation_id,actor_id,event_type) values (org,actor,'ingredient.stock_lot_recorded');
  return lot;
end;
$$;

create function food_identity.set_ingredient_lot_state(target_lot uuid, state text, note text)
returns void language plpgsql security definer set search_path = ''
as $$
declare org uuid; actor uuid;
begin
  select listing.organisation_id into org from public.ingredient_stock_lots as lot
    join public.ingredient_listings as listing on listing.id = lot.listing_id where lot.id = target_lot;
  perform 1 from public.organisations where id = org for update;
  actor := food_identity.require_team_role(org,array['owner']);
  if state is null or state not in ('hold','available') or note is null or char_length(btrim(note)) not between 3 and 500 then
    raise exception 'Enter a stock state and reason' using errcode = '22023';
  end if;
  update public.ingredient_stock_lots
    set status = state,state_note = btrim(note) where id = target_lot and status <> state
      and (state = 'hold' or best_before >= (now() at time zone 'Asia/Kolkata')::date);
  if found then
    insert into public.organisation_audit_events (organisation_id,actor_id,event_type) values (org,actor,'ingredient.stock_' || state);
  elsif not exists (select 1 from public.ingredient_stock_lots where id = target_lot and status = state) then
    raise exception 'Expired stock cannot be made available' using errcode = '55000';
  end if;
end;
$$;

create function food_identity.reserve_ingredient_stock(target_order uuid, should_reserve boolean, reservation_key uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  purchase public.ingredient_purchase_orders%rowtype;
  listing uuid;
  reservation uuid;
  candidate record;
  needed numeric;
  taken numeric;
  actor uuid;
  india_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  select * into purchase from public.ingredient_purchase_orders where id = target_order;
  perform 1 from public.organisations where id = purchase.supplier_id for update;
  actor := food_identity.require_team_role(purchase.supplier_id,array['owner','manager']);
  if should_reserve is null or reservation_key is null then
    raise exception 'Reservation operation is required' using errcode = '22023';
  end if;
  if not should_reserve then
    update public.ingredient_stock_reservations set released_at = now()
      where id = reservation_key and order_id = target_order and released_at is null;
    if found then
      insert into public.organisation_audit_events (organisation_id,actor_id,event_type)
        values (purchase.supplier_id,actor,'ingredient.stock_reservation_released');
    end if;
    return null;
  end if;

  select id into reservation from public.ingredient_stock_reservations where order_id = target_order and id = reservation_key;
  if found then return reservation; end if;
  select id into reservation from public.ingredient_stock_reservations where order_id = target_order and released_at is null;
  if found then return reservation; end if;
  if purchase.needed_by < india_today or not food_identity.supplier_is_eligible(purchase.supplier_id) then
    raise exception 'Order or supplier is no longer eligible' using errcode = '55000';
  end if;

  select listing_id into listing from public.ingredient_rfqs where id = purchase.rfq_id;
  needed := purchase.quantity_kg;
  insert into public.ingredient_stock_reservations (id,order_id) values (reservation_key,target_order) returning id into reservation;
  for candidate in
    select lot.id, lot.batch_reference, lot.best_before, lot.quantity_kg - coalesce((
      select sum(allocation.quantity_kg)
      from public.ingredient_stock_allocations as allocation
      join public.ingredient_stock_reservations as active on active.id = allocation.reservation_id
      where allocation.lot_id = lot.id and active.released_at is null
    ),0) as free_kg
    from public.ingredient_stock_lots as lot
    where lot.listing_id = listing and lot.status = 'available' and lot.best_before >= purchase.needed_by
    order by lot.best_before,lot.id
  loop
    if candidate.free_kg <= 0 then continue; end if;
    taken := least(needed,candidate.free_kg);
    insert into public.ingredient_stock_allocations (reservation_id,lot_id,batch_reference,best_before,quantity_kg)
      values (reservation,candidate.id,candidate.batch_reference,candidate.best_before,taken);
    needed := needed - taken;
    exit when needed = 0;
  end loop;
  if needed > 0 then
    raise exception 'Insufficient eligible stock for the full order quantity' using errcode = '55000';
  end if;
  insert into public.organisation_audit_events (organisation_id,actor_id,event_type)
    values (purchase.supplier_id,actor,'ingredient.stock_reserved');
  return reservation;
end;
$$;

create function public.advance_ingredient_sample(target_request uuid, transition text, detail text)
returns void language sql set search_path = '' as $$ select food_identity.advance_ingredient_sample(target_request,transition,detail) $$;
revoke all on function public.advance_ingredient_sample(uuid,text,text),food_identity.advance_ingredient_sample(uuid,text,text) from public,anon,authenticated;
grant execute on function public.advance_ingredient_sample(uuid,text,text),food_identity.advance_ingredient_sample(uuid,text,text) to authenticated;

create function public.record_ingredient_lot(target_listing uuid, batch text, amount numeric, expiry date)
returns uuid language sql set search_path = '' as $$ select food_identity.record_ingredient_lot(target_listing,batch,amount,expiry) $$;
revoke all on function public.record_ingredient_lot(uuid,text,numeric,date),food_identity.record_ingredient_lot(uuid,text,numeric,date) from public,anon,authenticated;
grant execute on function public.record_ingredient_lot(uuid,text,numeric,date),food_identity.record_ingredient_lot(uuid,text,numeric,date) to authenticated;

create function public.set_ingredient_lot_state(target_lot uuid, state text, note text)
returns void language sql set search_path = '' as $$ select food_identity.set_ingredient_lot_state(target_lot,state,note) $$;
revoke all on function public.set_ingredient_lot_state(uuid,text,text),food_identity.set_ingredient_lot_state(uuid,text,text) from public,anon,authenticated;
grant execute on function public.set_ingredient_lot_state(uuid,text,text),food_identity.set_ingredient_lot_state(uuid,text,text) to authenticated;

create function public.reserve_ingredient_stock(target_order uuid, should_reserve boolean, reservation_key uuid)
returns uuid language sql set search_path = '' as $$ select food_identity.reserve_ingredient_stock(target_order,should_reserve,reservation_key) $$;
revoke all on function public.reserve_ingredient_stock(uuid,boolean,uuid),food_identity.reserve_ingredient_stock(uuid,boolean,uuid) from public,anon,authenticated;
grant execute on function public.reserve_ingredient_stock(uuid,boolean,uuid),food_identity.reserve_ingredient_stock(uuid,boolean,uuid) to authenticated;
