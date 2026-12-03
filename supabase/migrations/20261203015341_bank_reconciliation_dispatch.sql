create table public.ingredient_bank_transfer_reports (
  id uuid primary key,
  order_id uuid not null references public.ingredient_purchase_orders(id),
  supplier_id uuid not null references public.organisations(id),
  transfer_reference text not null check (transfer_reference ~ '^[A-Z0-9][A-Z0-9/-]{5,79}$'),
  delivery_address text not null check (char_length(delivery_address) between 10 and 500),
  reported_total_inr numeric(24,2) not null check (reported_total_inr > 0),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected')),
  reported_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  review_note text check (char_length(review_note) between 3 and 500),
  check ((status = 'pending' and reviewed_at is null and reviewed_by is null and review_note is null)
    or (status <> 'pending' and reviewed_at is not null and reviewed_by is not null and review_note is not null))
);
create unique index ingredient_bank_transfer_active_idx
  on public.ingredient_bank_transfer_reports (order_id) where status in ('pending','confirmed');
create unique index ingredient_bank_transfer_reference_idx
  on public.ingredient_bank_transfer_reports (supplier_id,transfer_reference) where status = 'confirmed';
create index ingredient_bank_transfer_order_idx on public.ingredient_bank_transfer_reports (order_id,reported_at desc);
create index ingredient_bank_transfer_supplier_idx on public.ingredient_bank_transfer_reports (supplier_id);
create index ingredient_bank_transfer_reviewer_idx on public.ingredient_bank_transfer_reports (reviewed_by);

create table public.ingredient_shipments (
  order_id uuid primary key references public.ingredient_purchase_orders(id),
  reservation_id uuid not null unique references public.ingredient_stock_reservations(id),
  transfer_id uuid not null unique references public.ingredient_bank_transfer_reports(id),
  carrier text not null check (char_length(carrier) between 2 and 120),
  tracking_reference text not null check (char_length(tracking_reference) between 3 and 120),
  dispatched_at timestamptz not null default now(),
  delivered_at timestamptz
);

alter table public.ingredient_bank_transfer_reports enable row level security;
alter table public.ingredient_shipments enable row level security;
revoke all on public.ingredient_bank_transfer_reports, public.ingredient_shipments from public, anon, authenticated;
grant select on public.ingredient_bank_transfer_reports, public.ingredient_shipments to authenticated;

create policy transfer_order_participants on public.ingredient_bank_transfer_reports for select to authenticated using (
  exists (select 1 from public.ingredient_purchase_orders as purchase where purchase.id = ingredient_bank_transfer_reports.order_id)
);
create policy shipment_order_participants on public.ingredient_shipments for select to authenticated using (
  exists (select 1 from public.ingredient_purchase_orders as purchase where purchase.id = ingredient_shipments.order_id)
);

create function food_identity.report_ingredient_bank_transfer(target_order uuid, report_key uuid, bank_reference text, address text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  purchase public.ingredient_purchase_orders%rowtype;
  actor uuid;
  reference text := upper(btrim(bank_reference));
  destination text := btrim(address);
begin
  select * into purchase from public.ingredient_purchase_orders where id = target_order;
  actor := food_identity.require_team_role(purchase.buyer_id,array['owner']);
  perform 1 from public.organisations where id = purchase.supplier_id for update;
  if report_key is null or reference is null or reference !~ '^[A-Z0-9][A-Z0-9/-]{5,79}$'
    or destination is null or char_length(destination) not between 10 and 500 then
    raise exception 'Bank reference and delivery address required' using errcode = '22023';
  end if;
  if exists (select 1 from public.ingredient_bank_transfer_reports where id = report_key and order_id = target_order
    and transfer_reference = reference and delivery_address = destination) then return report_key; end if;
  if exists (select 1 from public.ingredient_bank_transfer_reports where order_id = target_order and status in ('pending','confirmed')) then
    raise exception 'An active payment report already exists' using errcode = '55000';
  end if;
  insert into public.ingredient_bank_transfer_reports
    (id,order_id,supplier_id,transfer_reference,delivery_address,reported_total_inr)
    values (report_key,target_order,purchase.supplier_id,reference,destination,purchase.landed_total_inr);
  insert into public.organisation_audit_events (organisation_id,actor_id,event_type)
    values (purchase.buyer_id,actor,'ingredient.bank_transfer_reported');
  return report_key;
end;
$$;

create function food_identity.review_ingredient_bank_transfer(target_report uuid, decision text, observed_credit numeric, note text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  report public.ingredient_bank_transfer_reports%rowtype;
  supplier uuid;
  buyer uuid;
  actor uuid;
begin
  select transfer.supplier_id, purchase.buyer_id into supplier,buyer
  from public.ingredient_bank_transfer_reports as transfer
  join public.ingredient_purchase_orders as purchase on purchase.id = transfer.order_id
  where transfer.id = target_report;
  perform 1 from public.organisations where id = supplier for update;
  actor := food_identity.require_team_role(supplier,array['owner']);
  if exists (select 1 from public.organisation_memberships where organisation_id = buyer and user_id = actor) then
    raise exception 'Payment review requires an independent supplier owner' using errcode = '42501';
  end if;
  select * into report from public.ingredient_bank_transfer_reports where id = target_report;
  if decision is null or decision not in ('confirmed','rejected') or note is null
    or char_length(btrim(note)) not between 3 and 500
    or (decision = 'confirmed' and observed_credit is distinct from report.reported_total_inr) then
    raise exception 'Check the bank credit, outcome and reconciliation note' using errcode = '22023';
  end if;
  if report.status = decision then return; end if;
  if report.status <> 'pending' then raise exception 'Payment report already decided' using errcode = '55000'; end if;
  update public.ingredient_bank_transfer_reports set status = decision, reviewed_at = now(),
    reviewed_by = actor, review_note = btrim(note) where id = target_report;
  insert into public.organisation_audit_events (organisation_id,actor_id,event_type)
    values (supplier,actor,'ingredient.bank_transfer_' || decision);
end;
$$;

create function food_identity.prevent_dispatched_stock_release()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.released_at is not null and old.released_at is null and
    exists (select 1 from public.ingredient_shipments where reservation_id = old.id) then
    raise exception 'Dispatched stock cannot be released back to inventory' using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke all on function food_identity.prevent_dispatched_stock_release() from public,anon,authenticated;
create trigger prevent_dispatched_ingredient_stock_release
  before update of released_at on public.ingredient_stock_reservations
  for each row execute function food_identity.prevent_dispatched_stock_release();

create function food_identity.dispatch_ingredient_order(target_order uuid, carrier_name text, tracking_code text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  purchase public.ingredient_purchase_orders%rowtype;
  actor uuid;
  reservation uuid;
  transfer uuid;
  shipment public.ingredient_shipments%rowtype;
  required_validity date;
begin
  select * into purchase from public.ingredient_purchase_orders where id = target_order;
  perform 1 from public.organisations where id = purchase.supplier_id for update;
  actor := food_identity.require_team_role(purchase.supplier_id,array['owner','manager']);
  select * into shipment from public.ingredient_shipments where order_id = target_order;
  if found then
    if shipment.carrier = btrim(carrier_name) and shipment.tracking_reference = btrim(tracking_code) then return; end if;
    raise exception 'Order already dispatched' using errcode = '55000';
  end if;
  select id into transfer from public.ingredient_bank_transfer_reports where order_id = target_order and status = 'confirmed';
  select id into reservation from public.ingredient_stock_reservations where order_id = target_order and released_at is null;
  required_validity := greatest(purchase.needed_by,(now() at time zone 'Asia/Kolkata')::date);
  if transfer is null or reservation is null or not food_identity.supplier_is_eligible(purchase.supplier_id)
    or (select coalesce(sum(quantity_kg),0) from public.ingredient_stock_allocations where reservation_id = reservation) <> purchase.quantity_kg
    or exists (
      select 1 from public.ingredient_stock_allocations as allocation
      join public.ingredient_stock_lots as lot on lot.id = allocation.lot_id
      where allocation.reservation_id = reservation and (lot.status <> 'available' or lot.best_before < required_validity)
    ) then
    raise exception 'Dispatch requires a reconciled transfer and eligible reserved stock' using errcode = '55000';
  end if;
  insert into public.ingredient_shipments (order_id,reservation_id,transfer_id,carrier,tracking_reference)
    values (target_order,reservation,transfer,btrim(carrier_name),btrim(tracking_code));
  insert into public.organisation_audit_events (organisation_id,actor_id,event_type)
    values (purchase.supplier_id,actor,'ingredient.shipment_dispatched');
end;
$$;

create function food_identity.confirm_ingredient_delivery(target_order uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare buyer uuid; actor uuid;
begin
  select buyer_id into buyer from public.ingredient_purchase_orders where id = target_order;
  actor := food_identity.require_team_role(buyer,array['owner']);
  update public.ingredient_shipments set delivered_at = now() where order_id = target_order and delivered_at is null;
  if found then
    insert into public.organisation_audit_events (organisation_id,actor_id,event_type)
      values (buyer,actor,'ingredient.shipment_received');
  elsif not exists (select 1 from public.ingredient_shipments where order_id = target_order) then
    raise exception 'No dispatch record exists' using errcode = '55000';
  end if;
end;
$$;

create function public.report_ingredient_bank_transfer(target_order uuid, report_key uuid, bank_reference text, address text)
returns uuid language sql set search_path = '' as $$ select food_identity.report_ingredient_bank_transfer(target_order,report_key,bank_reference,address) $$;
revoke all on function public.report_ingredient_bank_transfer(uuid,uuid,text,text),food_identity.report_ingredient_bank_transfer(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.report_ingredient_bank_transfer(uuid,uuid,text,text),food_identity.report_ingredient_bank_transfer(uuid,uuid,text,text) to authenticated;

create function public.review_ingredient_bank_transfer(target_report uuid, decision text, observed_credit numeric, note text)
returns void language sql set search_path = '' as $$ select food_identity.review_ingredient_bank_transfer(target_report,decision,observed_credit,note) $$;
revoke all on function public.review_ingredient_bank_transfer(uuid,text,numeric,text),food_identity.review_ingredient_bank_transfer(uuid,text,numeric,text) from public,anon,authenticated;
grant execute on function public.review_ingredient_bank_transfer(uuid,text,numeric,text),food_identity.review_ingredient_bank_transfer(uuid,text,numeric,text) to authenticated;

create function public.dispatch_ingredient_order(target_order uuid, carrier_name text, tracking_code text)
returns void language sql set search_path = '' as $$ select food_identity.dispatch_ingredient_order(target_order,carrier_name,tracking_code) $$;
revoke all on function public.dispatch_ingredient_order(uuid,text,text),food_identity.dispatch_ingredient_order(uuid,text,text) from public,anon,authenticated;
grant execute on function public.dispatch_ingredient_order(uuid,text,text),food_identity.dispatch_ingredient_order(uuid,text,text) to authenticated;

create function public.confirm_ingredient_delivery(target_order uuid)
returns void language sql set search_path = '' as $$ select food_identity.confirm_ingredient_delivery(target_order) $$;
revoke all on function public.confirm_ingredient_delivery(uuid),food_identity.confirm_ingredient_delivery(uuid) from public,anon,authenticated;
grant execute on function public.confirm_ingredient_delivery(uuid),food_identity.confirm_ingredient_delivery(uuid) to authenticated;
