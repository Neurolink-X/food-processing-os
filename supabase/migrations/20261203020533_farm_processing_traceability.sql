alter table public.ingredient_stock_lots add column processed_kg numeric(12,3) not null default 0
  check (processed_kg >= 0 and processed_kg <= quantity_kg);

create table public.ingredient_farm_intakes (
  lot_id uuid primary key references public.ingredient_stock_lots(id),
  grower_name text not null check (char_length(grower_name) between 2 and 120),
  origin_place text not null check (char_length(origin_place) between 2 and 120),
  source_reference text not null check (char_length(source_reference) between 2 and 120),
  received_on date not null check (isfinite(received_on)),
  recorded_at timestamptz not null default now()
);

create table public.ingredient_processing_runs (
  output_lot_id uuid primary key references public.ingredient_stock_lots(id),
  process_note text not null check (char_length(process_note) between 3 and 500),
  recorded_at timestamptz not null default now()
);

create table public.ingredient_processing_inputs (
  output_lot_id uuid not null references public.ingredient_processing_runs(output_lot_id),
  input_lot_id uuid not null references public.ingredient_stock_lots(id),
  amount_kg numeric(12,3) not null check (amount_kg > 0),
  primary key (output_lot_id,input_lot_id),
  check (output_lot_id <> input_lot_id)
);
create index ingredient_processing_inputs_input_idx on public.ingredient_processing_inputs(input_lot_id,output_lot_id);

create table public.ingredient_recalls (
  id uuid primary key default gen_random_uuid(),
  root_lot_id uuid not null unique references public.ingredient_stock_lots(id),
  reason text not null check (char_length(reason) between 3 and 500),
  opened_at timestamptz not null default now()
);
create table public.ingredient_recalled_lots (
  recall_id uuid not null references public.ingredient_recalls(id),
  lot_id uuid not null references public.ingredient_stock_lots(id),
  primary key (recall_id,lot_id)
);
create index ingredient_recalled_lot_idx on public.ingredient_recalled_lots(lot_id);

create table public.ingredient_order_recall_notices (
  recall_id uuid not null references public.ingredient_recalls(id),
  order_id uuid not null references public.ingredient_purchase_orders(id),
  reason text not null,
  affected_batches text[] not null,
  shipment_recorded boolean not null,
  created_at timestamptz not null default now(),
  primary key (recall_id,order_id)
);
create index ingredient_order_recalls_order_idx on public.ingredient_order_recall_notices(order_id);

alter table public.ingredient_farm_intakes enable row level security;
alter table public.ingredient_processing_runs enable row level security;
alter table public.ingredient_processing_inputs enable row level security;
alter table public.ingredient_recalls enable row level security;
alter table public.ingredient_recalled_lots enable row level security;
alter table public.ingredient_order_recall_notices enable row level security;

revoke all on public.ingredient_farm_intakes,public.ingredient_processing_runs,public.ingredient_processing_inputs,
  public.ingredient_recalls,public.ingredient_recalled_lots,public.ingredient_order_recall_notices from public,anon,authenticated;
grant select on public.ingredient_farm_intakes,public.ingredient_processing_runs,public.ingredient_processing_inputs,
  public.ingredient_recalls,public.ingredient_recalled_lots,public.ingredient_order_recall_notices to authenticated;

create policy farm_intakes_supplier on public.ingredient_farm_intakes for select to authenticated using (
  exists (select 1 from public.ingredient_stock_lots as lot where lot.id = ingredient_farm_intakes.lot_id)
);
create policy processing_runs_supplier on public.ingredient_processing_runs for select to authenticated using (
  exists (select 1 from public.ingredient_stock_lots as lot where lot.id = ingredient_processing_runs.output_lot_id)
);
create policy processing_inputs_supplier on public.ingredient_processing_inputs for select to authenticated using (
  exists (select 1 from public.ingredient_processing_runs as run where run.output_lot_id = ingredient_processing_inputs.output_lot_id)
);
create policy recalls_supplier on public.ingredient_recalls for select to authenticated using (
  exists (select 1 from public.ingredient_stock_lots as lot where lot.id = ingredient_recalls.root_lot_id)
);
create policy recalled_lots_supplier on public.ingredient_recalled_lots for select to authenticated using (
  exists (select 1 from public.ingredient_stock_lots as lot where lot.id = ingredient_recalled_lots.lot_id)
);
create policy order_notice_participants on public.ingredient_order_recall_notices for select to authenticated using (
  exists (select 1 from public.ingredient_purchase_orders as purchase where purchase.id = ingredient_order_recall_notices.order_id)
);

create function food_identity.record_farm_intake(
  target_lot uuid, grower text, place text, source_ref text, received date
)
returns void language plpgsql security definer set search_path = ''
as $$
declare org uuid; actor uuid;
begin
  select listing.organisation_id into org from public.ingredient_stock_lots as lot
    join public.ingredient_listings as listing on listing.id = lot.listing_id where lot.id = target_lot;
  perform 1 from public.organisations where id = org for update;
  actor := food_identity.require_team_role(org,array['owner','manager']);
  if received is null or not isfinite(received) or received > (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Provide the actual receipt date' using errcode = '22023';
  end if;
  if exists (select 1 from public.ingredient_processing_runs where output_lot_id = target_lot)
    or exists (select 1 from public.ingredient_recalled_lots where lot_id = target_lot) then
    raise exception 'This batch cannot receive a farm intake record' using errcode = '55000';
  end if;
  insert into public.ingredient_farm_intakes (lot_id,grower_name,origin_place,source_reference,received_on)
    values (target_lot,btrim(grower),btrim(place),btrim(source_ref),received)
    on conflict (lot_id) do nothing;
  if found then
    insert into public.organisation_audit_events (organisation_id,actor_id,event_type) values (org,actor,'ingredient.farm_intake_recorded');
  elsif not exists (select 1 from public.ingredient_farm_intakes where lot_id = target_lot and grower_name = btrim(grower)
    and origin_place = btrim(place) and source_reference = btrim(source_ref) and received_on = received) then
    raise exception 'Farm origin is already recorded' using errcode = '55000';
  end if;
end;
$$;

create function food_identity.record_ingredient_processing(
  output_listing uuid, batch text, output_amount numeric, expiry date, process_description text, inputs jsonb
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  org uuid;
  actor uuid;
  output_id uuid;
  part record;
  input_total numeric := 0;
  free_amount numeric;
  earliest date;
begin
  select organisation_id into org from public.ingredient_listings where id = output_listing;
  perform 1 from public.organisations where id = org for update;
  actor := food_identity.require_team_role(org,array['owner','manager']);
  if jsonb_typeof(inputs) is distinct from 'object' then raise exception 'Input lots are required' using errcode='22023'; end if;
  if (select count(*) from jsonb_each(inputs)) not between 1 and 12 then
    raise exception 'Select one to twelve input batches' using errcode='22023';
  end if;
  if exists (select 1 from public.ingredient_stock_lots where listing_id = output_listing and batch_reference = upper(btrim(batch))) then
    raise exception 'Use a new output batch reference' using errcode='22023';
  end if;

  output_id := food_identity.record_ingredient_lot(output_listing,batch,output_amount,expiry);
  insert into public.ingredient_processing_runs (output_lot_id,process_note) values (output_id,btrim(process_description));
  for part in select key::uuid as lot_id,value::numeric as amount from jsonb_each_text(inputs) order by key loop
    if part.amount is null or part.amount <= 0 or part.amount >= 1000000000 or part.amount <> round(part.amount,3) then
      raise exception 'Invalid input weight' using errcode='22023';
    end if;
    select lot.best_before,
      lot.quantity_kg - lot.processed_kg - coalesce((
        select sum(allocation.quantity_kg) from public.ingredient_stock_allocations as allocation
        join public.ingredient_stock_reservations as reservation on reservation.id = allocation.reservation_id
        where allocation.lot_id = lot.id and reservation.released_at is null
      ),0)
    into earliest,free_amount
    from public.ingredient_stock_lots as lot join public.ingredient_listings as listing on listing.id = lot.listing_id
    where lot.id = part.lot_id and listing.organisation_id = org and lot.id <> output_id and lot.status = 'available'
      and (exists (select 1 from public.ingredient_farm_intakes where lot_id = lot.id)
        or exists (select 1 from public.ingredient_processing_runs where output_lot_id = lot.id));
    if not found or expiry > earliest or part.amount > free_amount then
      raise exception 'Input stock, traceability or shelf life failed validation' using errcode='55000';
    end if;
    update public.ingredient_stock_lots set processed_kg = processed_kg + part.amount where id = part.lot_id;
    insert into public.ingredient_processing_inputs (output_lot_id,input_lot_id,amount_kg) values (output_id,part.lot_id,part.amount);
    input_total := input_total + part.amount;
  end loop;
  if output_amount > input_total then raise exception 'Output exceeds recorded inputs' using errcode='22023'; end if;
  insert into public.organisation_audit_events (organisation_id,actor_id,event_type) values (org,actor,'ingredient.processing_run_recorded');
  return output_id;
end;
$$;

create function food_identity.open_ingredient_recall(target_lot uuid, recall_reason text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare org uuid; actor uuid; new_recall uuid;
begin
  select listing.organisation_id into org from public.ingredient_stock_lots as lot
    join public.ingredient_listings as listing on listing.id = lot.listing_id where lot.id = target_lot;
  perform 1 from public.organisations where id = org for update;
  actor := food_identity.require_team_role(org,array['owner']);
  insert into public.ingredient_recalls (root_lot_id,reason) values (target_lot,btrim(recall_reason))
    on conflict (root_lot_id) do nothing returning id into new_recall;
  if not found then
    select id into new_recall from public.ingredient_recalls where root_lot_id = target_lot and reason = btrim(recall_reason);
    if new_recall is null then raise exception 'Recall already exists for this batch' using errcode='55000'; end if;
    return new_recall;
  end if;

  with recursive affected(lot_id) as (
    select target_lot
    union
    select lineage.output_lot_id from public.ingredient_processing_inputs as lineage
      join affected on affected.lot_id = lineage.input_lot_id
  )
  insert into public.ingredient_recalled_lots(recall_id,lot_id) select new_recall,affected.lot_id from affected;

  update public.ingredient_stock_lots set status = 'hold', state_note = 'Recall: ' || left(btrim(recall_reason),480)
    where id in (select lot_id from public.ingredient_recalled_lots where recall_id = new_recall);

  insert into public.ingredient_order_recall_notices(recall_id,order_id,reason,affected_batches,shipment_recorded)
    select new_recall,reservation.order_id,btrim(recall_reason),
      array_agg(distinct allocation.batch_reference order by allocation.batch_reference),bool_or(shipment.order_id is not null)
    from public.ingredient_recalled_lots as recalled
    join public.ingredient_stock_allocations as allocation on allocation.lot_id = recalled.lot_id
    join public.ingredient_stock_reservations as reservation on reservation.id = allocation.reservation_id
    left join public.ingredient_shipments as shipment on shipment.order_id = reservation.order_id
    where recalled.recall_id = new_recall and reservation.released_at is null
    group by reservation.order_id;
  insert into public.organisation_audit_events (organisation_id,actor_id,event_type) values (org,actor,'ingredient.recall_opened');
  return new_recall;
end;
$$;

create function food_identity.block_recalled_lot_release()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.status = 'available' and exists (select 1 from public.ingredient_recalled_lots where lot_id = new.id) then
    raise exception 'Recalled batches cannot be released' using errcode='55000';
  end if;
  return new;
end;
$$;
revoke all on function food_identity.block_recalled_lot_release() from public,anon,authenticated;
create trigger block_recalled_lot_release before update of status on public.ingredient_stock_lots
  for each row execute function food_identity.block_recalled_lot_release();

create or replace function food_identity.reserve_ingredient_stock(target_order uuid, should_reserve boolean, reservation_key uuid)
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
    select lot.id, lot.batch_reference, lot.best_before, lot.quantity_kg - lot.processed_kg - coalesce((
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


create function public.record_farm_intake(target_lot uuid, grower text, place text, source_ref text, received date)
returns void language sql set search_path = '' as $$ select food_identity.record_farm_intake(target_lot,grower,place,source_ref,received) $$;
revoke all on function public.record_farm_intake(uuid,text,text,text,date),food_identity.record_farm_intake(uuid,text,text,text,date) from public,anon,authenticated;
grant execute on function public.record_farm_intake(uuid,text,text,text,date),food_identity.record_farm_intake(uuid,text,text,text,date) to authenticated;

create function public.record_ingredient_processing(output_listing uuid, batch text, output_amount numeric, expiry date, process_description text, inputs jsonb)
returns uuid language sql set search_path = '' as $$ select food_identity.record_ingredient_processing(output_listing,batch,output_amount,expiry,process_description,inputs) $$;
revoke all on function public.record_ingredient_processing(uuid,text,numeric,date,text,jsonb),food_identity.record_ingredient_processing(uuid,text,numeric,date,text,jsonb) from public,anon,authenticated;
grant execute on function public.record_ingredient_processing(uuid,text,numeric,date,text,jsonb),food_identity.record_ingredient_processing(uuid,text,numeric,date,text,jsonb) to authenticated;

create function public.open_ingredient_recall(target_lot uuid, recall_reason text)
returns uuid language sql set search_path = '' as $$ select food_identity.open_ingredient_recall(target_lot,recall_reason) $$;
revoke all on function public.open_ingredient_recall(uuid,text),food_identity.open_ingredient_recall(uuid,text) from public,anon,authenticated;
grant execute on function public.open_ingredient_recall(uuid,text),food_identity.open_ingredient_recall(uuid,text) to authenticated;
