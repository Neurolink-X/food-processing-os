-- Backorders require an independently approved delivery estimate. No automated payment or stock promise.
create table public.ingredient_backorders(
 order_id uuid primary key references public.ingredient_purchase_orders(id),
 expected_by date not null check(isfinite(expected_by)),
 reason text not null check(char_length(btrim(reason)) between 5 and 500),
 proposed_by uuid not null references auth.users(id),proposed_at timestamptz not null default now(),
 decision text not null default 'pending' check(decision in('pending','approved','rejected')),
 decided_by uuid references auth.users(id),decided_at timestamptz,decision_note text,
 check((decision='pending' and decided_by is null and decided_at is null and decision_note is null)
 or (decision<>'pending' and decided_by is not null and decided_by<>proposed_by and decided_at is not null and decision_note is not null and char_length(btrim(decision_note)) between 3 and 500))
);
create table public.ingredient_backorder_reservation_events(
 id uuid primary key,order_id uuid not null references public.ingredient_backorders(order_id),
 reservation_id uuid not null references public.ingredient_stock_reservations(id),
 added_kg numeric(12,3) not null check(added_kg>=0),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now()
);
create index ingredient_backorder_events_order_idx on public.ingredient_backorder_reservation_events(order_id,created_at desc);
alter table public.ingredient_backorders enable row level security;
alter table public.ingredient_backorder_reservation_events enable row level security;
revoke all on public.ingredient_backorders,public.ingredient_backorder_reservation_events from public,anon,authenticated;
grant select on public.ingredient_backorders,public.ingredient_backorder_reservation_events to authenticated;
create policy backorder_participants on public.ingredient_backorders for select to authenticated using(exists(select 1 from public.ingredient_purchase_orders p where p.id=order_id));
create policy backorder_events_participants on public.ingredient_backorder_reservation_events for select to authenticated using(exists(select 1 from public.ingredient_backorders b where b.order_id=ingredient_backorder_reservation_events.order_id));

create function food_identity.propose_ingredient_backorder(target_order uuid,estimated date,details text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;b public.ingredient_backorders%rowtype;actor uuid;
begin
 select * into p from public.ingredient_purchase_orders where id=target_order;
 actor:=food_identity.require_team_role(p.supplier_id,array['owner','manager']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.supplier_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501';end if;
 select * into b from public.ingredient_backorders where order_id=target_order;
 if found then
 if b.expected_by=estimated and b.reason=btrim(details) then return;end if;
 raise exception 'Backorder proposal already recorded' using errcode='55000';end if;
 if estimated is null or not isfinite(estimated) or estimated<greatest(p.needed_by,(now() at time zone 'Asia/Kolkata')::date) or estimated>(now() at time zone 'Asia/Kolkata')::date+365 or details is null or char_length(btrim(details)) not between 5 and 500 then raise exception 'Invalid delivery estimate or reason' using errcode='22023';end if;
 if not food_identity.supplier_is_eligible(p.supplier_id) or exists(select 1 from public.ingredient_shipments where order_id=target_order) then raise exception 'Eligible undispatched order required' using errcode='55000';end if;
 insert into public.ingredient_backorders(order_id,expected_by,reason,proposed_by) values(target_order,estimated,btrim(details),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,actor,'ingredient.backorder_proposed');
end $$;

create function food_identity.decide_ingredient_backorder(target_order uuid,outcome text,note text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;b public.ingredient_backorders%rowtype;actor uuid;
begin
 select * into p from public.ingredient_purchase_orders where id=target_order;
 actor:=food_identity.require_team_role(p.buyer_id,array['owner']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.buyer_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.supplier_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501';end if;
 if outcome is null or outcome not in('approved','rejected') or note is null or char_length(btrim(note)) not between 3 and 500 then raise exception 'Decision and reason required' using errcode='22023';end if;
 select * into b from public.ingredient_backorders where order_id=target_order for update;
 if not found then raise exception 'Backorder proposal required' using errcode='55000';end if;
 if b.decision=outcome and b.decided_by=actor and b.decision_note=btrim(note) then return;end if;
 if b.decision<>'pending' or exists(select 1 from public.ingredient_shipments where order_id=target_order) or (outcome='approved' and (b.expected_by<(now() at time zone 'Asia/Kolkata')::date or not food_identity.supplier_is_eligible(p.supplier_id))) then raise exception 'Proposal no longer available' using errcode='55000';end if;
 update public.ingredient_backorders set decision=outcome,decided_by=actor,decided_at=now(),decision_note=btrim(note) where order_id=target_order;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,'ingredient.backorder_'||outcome);
end $$;

create function food_identity.reserve_backorder_stock(target_order uuid,event_key uuid)
returns numeric language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;b public.ingredient_backorders%rowtype;
 prior public.ingredient_backorder_reservation_events%rowtype;actor uuid;listing uuid;reservation uuid;needed numeric;added numeric:=0;taken numeric;validity date;candidate record;
begin
 select * into p from public.ingredient_purchase_orders where id=target_order;
 actor:=food_identity.require_team_role(p.supplier_id,array['owner','manager']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.supplier_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501';end if;
 if event_key is null then raise exception 'Reservation event key required' using errcode='22023';end if;
 select * into prior from public.ingredient_backorder_reservation_events where id=event_key;
 if found then
 if prior.order_id=target_order then return prior.added_kg;end if;
 raise exception 'Reservation key unavailable' using errcode='22023';end if;
 select * into b from public.ingredient_backorders where order_id=target_order and decision='approved';
 if not found or not food_identity.supplier_is_eligible(p.supplier_id) or exists(select 1 from public.ingredient_shipments s where s.order_id=target_order and (s.delivered_at is not null or not exists(select 1 from public.ingredient_shipment_parts sp where sp.order_id=target_order))) then raise exception 'Approved open backorder required' using errcode='55000';end if;
 select id into reservation from public.ingredient_stock_reservations where order_id=target_order and released_at is null;
 if reservation is null then
 insert into public.ingredient_stock_reservations(order_id) values(target_order) returning id into reservation;end if;
 select p.quantity_kg-coalesce(sum(quantity_kg),0) into needed from public.ingredient_stock_allocations where reservation_id=reservation;
 if needed<0 then raise exception 'Reservation exceeds order quantity' using errcode='55000';end if;
 validity:=greatest(p.needed_by,b.expected_by,(now() at time zone 'Asia/Kolkata')::date);
 select listing_id into listing from public.ingredient_rfqs where id=p.rfq_id;
 for candidate in
 select l.id,l.batch_reference,l.best_before,l.quantity_kg-l.processed_kg-coalesce((
 select sum(a.quantity_kg) from public.ingredient_stock_allocations a join public.ingredient_stock_reservations r on r.id=a.reservation_id where a.lot_id=l.id and r.released_at is null),0) as free_kg
 from public.ingredient_stock_lots l where l.listing_id=listing and l.status='available' and l.best_before>=validity
 and not exists(select 1 from public.ingredient_recalled_lots x where x.lot_id=l.id)
 order by l.best_before,l.id
 loop
 exit when needed=0;
 if candidate.free_kg<=0 then continue;end if;
 taken:=least(needed,candidate.free_kg);
 insert into public.ingredient_stock_allocations as a(reservation_id,lot_id,batch_reference,best_before,quantity_kg)
 values(reservation,candidate.id,candidate.batch_reference,candidate.best_before,taken)
 on conflict(reservation_id,lot_id) do update set quantity_kg=a.quantity_kg+excluded.quantity_kg;
 needed:=needed-taken;added:=added+taken;
 end loop;
 insert into public.ingredient_backorder_reservation_events(id,order_id,reservation_id,added_kg,created_by)
 values(event_key,target_order,reservation,added,actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,actor,'ingredient.backorder_reservation_checked');
 return added;
end $$;

create function public.propose_ingredient_backorder(target_order uuid,estimated date,details text) returns void language sql set search_path='' as $$select food_identity.propose_ingredient_backorder(target_order,estimated,details)$$;
create function public.decide_ingredient_backorder(target_order uuid,outcome text,note text) returns void language sql set search_path='' as $$select food_identity.decide_ingredient_backorder(target_order,outcome,note)$$;
create function public.reserve_backorder_stock(target_order uuid,event_key uuid) returns numeric language sql set search_path='' as $$select food_identity.reserve_backorder_stock(target_order,event_key)$$;
revoke all on function public.propose_ingredient_backorder(uuid,date,text),food_identity.propose_ingredient_backorder(uuid,date,text),public.decide_ingredient_backorder(uuid,text,text),food_identity.decide_ingredient_backorder(uuid,text,text),public.reserve_backorder_stock(uuid,uuid),food_identity.reserve_backorder_stock(uuid,uuid) from public,anon,authenticated;
grant execute on function public.propose_ingredient_backorder(uuid,date,text),food_identity.propose_ingredient_backorder(uuid,date,text),public.decide_ingredient_backorder(uuid,text,text),food_identity.decide_ingredient_backorder(uuid,text,text),public.reserve_backorder_stock(uuid,uuid),food_identity.reserve_backorder_stock(uuid,uuid) to authenticated;

create or replace function food_identity.dispatch_ingredient_part(target_order uuid,part_key uuid,amount numeric,carrier_name text,tracking_code text)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;s public.ingredient_shipments%rowtype;prior public.ingredient_shipment_parts%rowtype;
 actor uuid;reservation uuid;transfer uuid;needed numeric;candidate record;taken numeric;sent numeric;validity date;agreed date;reserved numeric;
begin
 select * into p from public.ingredient_purchase_orders where id=target_order;
 actor:=food_identity.require_team_role(p.supplier_id,array['owner','manager']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.supplier_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501';end if;
 if part_key is null or amount is null or amount<=0 or amount>p.quantity_kg or amount<>round(amount,3) or carrier_name is null or char_length(btrim(carrier_name)) not between 2 and 120 or tracking_code is null or char_length(btrim(tracking_code)) not between 3 and 120 then raise exception 'Invalid shipment details' using errcode='22023';end if;
 select * into prior from public.ingredient_shipment_parts where id=part_key;
 if found then
  if prior.order_id=target_order and prior.quantity_kg=amount and prior.carrier=btrim(carrier_name) and prior.tracking_reference=btrim(tracking_code) then return part_key;end if;
  raise exception 'Shipment key already used' using errcode='22023';end if;
 select * into s from public.ingredient_shipments where order_id=target_order for update;
 if found and (s.delivered_at is not null or not exists(select 1 from public.ingredient_shipment_parts where order_id=target_order)) then raise exception 'Order already dispatched via whole-order workflow' using errcode='55000';end if;
 select id into transfer from public.ingredient_bank_transfer_reports where order_id=target_order and status='confirmed';
 select id into reservation from public.ingredient_stock_reservations where order_id=target_order and released_at is null;
 select expected_by into agreed from public.ingredient_backorders where order_id=target_order and decision='approved';
 select coalesce(sum(quantity_kg),0) into reserved from public.ingredient_stock_allocations where reservation_id=reservation;
 if transfer is null or reservation is null or not food_identity.supplier_is_eligible(p.supplier_id) or reserved>p.quantity_kg or (agreed is null and reserved<>p.quantity_kg) then raise exception 'Confirmed payment and eligible reservation required' using errcode='55000';end if;
 if s.order_id is not null and (s.reservation_id<>reservation or s.transfer_id<>transfer) then raise exception 'Order shipment envelope changed' using errcode='55000';end if;
 select coalesce(sum(quantity_kg),0) into sent from public.ingredient_shipment_parts where order_id=target_order;
 if sent+amount>p.quantity_kg then raise exception 'Shipment exceeds outstanding quantity' using errcode='55000';end if;
 validity:=greatest(p.needed_by,agreed,(now() at time zone 'Asia/Kolkata')::date);
 if s.order_id is null then
  insert into public.ingredient_shipments(order_id,reservation_id,transfer_id,carrier,tracking_reference)
  values(target_order,reservation,transfer,btrim(carrier_name),btrim(tracking_code));
 end if;
 insert into public.ingredient_shipment_parts(id,order_id,quantity_kg,carrier,tracking_reference,dispatched_by)
 values(part_key,target_order,amount,btrim(carrier_name),btrim(tracking_code),actor);
 needed:=amount;
 for candidate in
 select a.lot_id,a.quantity_kg-coalesce((select sum(x.quantity_kg) from public.ingredient_shipment_part_lots x where x.reservation_id=a.reservation_id and x.lot_id=a.lot_id),0) as remaining
 from public.ingredient_stock_allocations a join public.ingredient_stock_lots l on l.id=a.lot_id
 where a.reservation_id=reservation and l.status='available' and l.best_before>=validity
 and not exists(select 1 from public.ingredient_recalled_lots r where r.lot_id=l.id)
 order by l.best_before,l.id
 loop
  if candidate.remaining<=0 then continue;end if;
  taken:=least(needed,candidate.remaining);
  insert into public.ingredient_shipment_part_lots(part_id,reservation_id,lot_id,quantity_kg) values(part_key,reservation,candidate.lot_id,taken);
  needed:=needed-taken;exit when needed=0;
 end loop;
 if needed>0 then raise exception 'Insufficient eligible reserved stock for shipment' using errcode='55000';end if;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,actor,'ingredient.part_dispatched');
 return part_key;
end $$;


create or replace function food_identity.dispatch_ingredient_order(target_order uuid, carrier_name text, tracking_code text)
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
  if exists(select 1 from public.ingredient_backorders where order_id=target_order and decision='approved') then
    raise exception 'Use individual shipment dispatch for approved backorder' using errcode='55000';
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

