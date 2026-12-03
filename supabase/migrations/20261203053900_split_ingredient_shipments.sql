-- Split dispatches share the existing fully paid, fully reserved order envelope.
-- Parent shipment is a compatibility envelope, not evidence that all stock was dispatched.
create table public.ingredient_shipment_parts (
 id uuid primary key,
 order_id uuid not null references public.ingredient_shipments(order_id),
 quantity_kg numeric(12,3) not null check(quantity_kg>0),
 carrier text not null check(char_length(btrim(carrier)) between 2 and 120),
 tracking_reference text not null check(char_length(btrim(tracking_reference)) between 3 and 120),
 dispatched_at timestamptz not null default now(),
 dispatched_by uuid not null references auth.users(id),
 delivered_at timestamptz,
 delivered_by uuid references auth.users(id),
 unique(order_id,carrier,tracking_reference),
 check((delivered_at is null)=(delivered_by is null)),
 check(delivered_at is null or delivered_at>=dispatched_at)
);
create index ingredient_shipment_parts_order_idx on public.ingredient_shipment_parts(order_id,dispatched_at,id);
create table public.ingredient_shipment_part_lots (
 part_id uuid not null references public.ingredient_shipment_parts(id),
 reservation_id uuid not null,
 lot_id uuid not null,
 quantity_kg numeric(12,3) not null check(quantity_kg>0),
 primary key(part_id,lot_id),
 foreign key(reservation_id,lot_id) references public.ingredient_stock_allocations(reservation_id,lot_id)
);
create index ingredient_shipment_part_lots_allocation_idx on public.ingredient_shipment_part_lots(reservation_id,lot_id);
alter table public.ingredient_shipment_parts enable row level security;
alter table public.ingredient_shipment_part_lots enable row level security;
revoke all on public.ingredient_shipment_parts,public.ingredient_shipment_part_lots from public,anon,authenticated;
grant select on public.ingredient_shipment_parts,public.ingredient_shipment_part_lots to authenticated;
create policy shipment_parts_participants on public.ingredient_shipment_parts for select to authenticated using(
 exists(select 1 from public.ingredient_purchase_orders p where p.id=order_id));
create policy shipment_part_lots_participants on public.ingredient_shipment_part_lots for select to authenticated using(
 exists(select 1 from public.ingredient_shipment_parts p where p.id=part_id));

create function food_identity.guard_split_order_delivery()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.delivered_at is not null and old.delivered_at is null
 and exists(select 1 from public.ingredient_shipment_parts where order_id=new.order_id)
 and ((select coalesce(sum(quantity_kg),0) from public.ingredient_shipment_parts where order_id=new.order_id and delivered_at is not null)
 <> (select quantity_kg from public.ingredient_purchase_orders where id=new.order_id)
 or exists(select 1 from public.ingredient_shipment_parts where order_id=new.order_id and delivered_at is null))
 then raise exception 'Confirm each shipment and complete the order quantity first' using errcode='55000';end if;
 return new;
end $$;
revoke all on function food_identity.guard_split_order_delivery() from public,anon,authenticated;
create trigger guard_split_order_delivery before update of delivered_at on public.ingredient_shipments
 for each row execute function food_identity.guard_split_order_delivery();

create function food_identity.dispatch_ingredient_part(target_order uuid,part_key uuid,amount numeric,carrier_name text,tracking_code text)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;s public.ingredient_shipments%rowtype;prior public.ingredient_shipment_parts%rowtype;
 actor uuid;reservation uuid;transfer uuid;needed numeric;candidate record;taken numeric;sent numeric;validity date;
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
 if transfer is null or reservation is null or not food_identity.supplier_is_eligible(p.supplier_id) or (select coalesce(sum(quantity_kg),0) from public.ingredient_stock_allocations where reservation_id=reservation)<>p.quantity_kg then raise exception 'Confirmed payment and full reservation required' using errcode='55000';end if;
 if s.order_id is not null and (s.reservation_id<>reservation or s.transfer_id<>transfer) then raise exception 'Order shipment envelope changed' using errcode='55000';end if;
 select coalesce(sum(quantity_kg),0) into sent from public.ingredient_shipment_parts where order_id=target_order;
 if sent+amount>p.quantity_kg then raise exception 'Shipment exceeds outstanding quantity' using errcode='55000';end if;
 validity:=greatest(p.needed_by,(now() at time zone 'Asia/Kolkata')::date);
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

create function food_identity.receive_ingredient_part(part_key uuid)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;part public.ingredient_shipment_parts%rowtype;actor uuid;
begin
 select po.* into p from public.ingredient_purchase_orders po join public.ingredient_shipment_parts sp on sp.order_id=po.id where sp.id=part_key;
 actor:=food_identity.require_team_role(p.buyer_id,array['owner']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.buyer_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.supplier_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501';end if;
 perform 1 from public.ingredient_shipments where order_id=p.id for update;
 select * into part from public.ingredient_shipment_parts where id=part_key for update;
 if part.delivered_at is not null then return;end if;
 update public.ingredient_shipment_parts set delivered_at=now(),delivered_by=actor where id=part_key;
 if (select coalesce(sum(quantity_kg),0) from public.ingredient_shipment_parts where order_id=p.id and delivered_at is not null)=p.quantity_kg then
  update public.ingredient_shipments set delivered_at=now() where order_id=p.id and delivered_at is null;
 end if;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,'ingredient.part_received');
end $$;

create function public.dispatch_ingredient_part(target_order uuid,part_key uuid,amount numeric,carrier_name text,tracking_code text)
returns uuid language sql set search_path='' as $$select food_identity.dispatch_ingredient_part(target_order,part_key,amount,carrier_name,tracking_code)$$;
create function public.receive_ingredient_part(part_key uuid)
returns void language sql set search_path='' as $$select food_identity.receive_ingredient_part(part_key)$$;
revoke all on function public.dispatch_ingredient_part(uuid,uuid,numeric,text,text),food_identity.dispatch_ingredient_part(uuid,uuid,numeric,text,text),public.receive_ingredient_part(uuid),food_identity.receive_ingredient_part(uuid) from public,anon,authenticated;
grant execute on function public.dispatch_ingredient_part(uuid,uuid,numeric,text,text),food_identity.dispatch_ingredient_part(uuid,uuid,numeric,text,text),public.receive_ingredient_part(uuid),food_identity.receive_ingredient_part(uuid) to authenticated;
