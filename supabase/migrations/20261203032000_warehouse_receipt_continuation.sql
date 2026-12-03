-- Preserve original receipt, track whole held-batch relocation, and link previously unlinked stock once.
alter table public.harvest_warehouse_receipts add column linked_later_at timestamptz;
alter table public.harvest_warehouse_receipts add column current_warehouse_id uuid;
alter table public.harvest_warehouse_receipts add foreign key(buyer_id,current_warehouse_id) references public.buyer_warehouses(organisation_id,id);
create index warehouse_receipt_current_idx on public.harvest_warehouse_receipts(current_warehouse_id);
create table public.harvest_warehouse_movements (
 id uuid primary key, pickup_id uuid not null references public.harvest_warehouse_receipts(pickup_id),
 buyer_id uuid not null references public.organisations(id), from_warehouse_id uuid not null, to_warehouse_id uuid not null,
 quantity_kg numeric(12,3) not null check(quantity_kg>0), reference text not null check(char_length(reference) between 3 and 120),
 note text not null check(char_length(note) between 3 and 500), moved_by uuid not null references auth.users(id), moved_at timestamptz not null default now(),
 foreign key(buyer_id,from_warehouse_id) references public.buyer_warehouses(organisation_id,id),
 foreign key(buyer_id,to_warehouse_id) references public.buyer_warehouses(organisation_id,id),
 check(from_warehouse_id<>to_warehouse_id), unique(buyer_id,reference)
);
create index warehouse_movements_receipt_idx on public.harvest_warehouse_movements(pickup_id,moved_at desc,id);
alter table public.harvest_warehouse_movements enable row level security;
revoke all on public.harvest_warehouse_movements from public,anon,authenticated;
grant select on public.harvest_warehouse_movements to authenticated;
create policy warehouse_movement_read on public.harvest_warehouse_movements for select to authenticated using (
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=harvest_warehouse_movements.buyer_id and m.user_id=(select auth.uid()))
);
create or replace function food_identity.receive_harvest_at_warehouse(target_pickup uuid,target_warehouse uuid,target_listing uuid,batch text,expiry date,received date,receipt_ref text,note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare pickup public.harvest_pickups%rowtype; enquiry public.harvest_enquiries%rowtype; previous public.harvest_warehouse_receipts%rowtype;
 actor uuid; lot uuid; batch_name text:=upper(btrim(batch)); supplier_name text; origin_place text;
 today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 select * into pickup from public.harvest_pickups where id=target_pickup;
 select * into enquiry from public.harvest_enquiries where id=pickup.enquiry_id;
 perform 1 from public.organisations where id=enquiry.buyer_id for update;
 actor:=food_identity.require_team_role(enquiry.buyer_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=enquiry.supplier_id and user_id=actor) then
  raise exception 'Independent buyer required' using errcode='42501';
 end if;
 select * into pickup from public.harvest_pickups where id=target_pickup;
 if pickup.status is distinct from 'accepted' or enquiry.destination_country is distinct from 'IN' then raise exception 'Accepted domestic pickup required' using errcode='55000'; end if;
 if batch_name is null or char_length(batch_name) not between 2 and 80 or received is null or not isfinite(received)
  or received<(pickup.receipt_at at time zone 'Asia/Kolkata')::date or received>today or expiry is null or not isfinite(expiry) or expiry<received
  or receipt_ref is null or char_length(btrim(receipt_ref)) not between 3 and 120 or note is null or char_length(btrim(note)) not between 3 and 500 then
  raise exception 'Valid physical receipt, date, shelf life and batch required' using errcode='22023';
 end if;
 select * into previous from public.harvest_warehouse_receipts where pickup_id=target_pickup;
 if found then
  if previous.warehouse_id=target_warehouse and previous.batch_reference=batch_name and previous.best_before=expiry and previous.received_on=received
   and previous.receipt_reference=btrim(receipt_ref) and previous.receipt_note=btrim(note)
   and ((target_listing is null and (previous.lot_id is null or previous.linked_later_at is not null)) or exists(select 1 from public.ingredient_stock_lots where id=previous.lot_id and listing_id=target_listing))
  then return previous.pickup_id; end if;
  raise exception 'Pickup already received; do not create duplicate stock' using errcode='55000';
 end if;
 if not exists(select 1 from public.buyer_warehouses where id=target_warehouse and organisation_id=enquiry.buyer_id and closed_at is null) then
  raise exception 'Active buyer warehouse required' using errcode='42501';
 end if;
 if target_listing is not null then
  if not exists(select 1 from public.ingredient_listings where id=target_listing and organisation_id=enquiry.buyer_id and lower(btrim(name))=lower(btrim(enquiry.crop))) then
   raise exception 'Select an owned ingredient listing matching the harvested crop' using errcode='42501';
  end if;
  if exists(select 1 from public.ingredient_stock_lots where listing_id=target_listing and batch_reference=batch_name) then
   raise exception 'Batch reference is already used' using errcode='22023';
  end if;
  -- Existing lot API creates a held lot and checks expiry; no second stock balance.
  lot:=food_identity.record_ingredient_lot(target_listing,batch_name,pickup.net_kg,expiry);
  select name into supplier_name from public.organisations where id=enquiry.supplier_id;
  select collection_place into origin_place from public.harvest_offers where id=enquiry.offer_id;
  insert into public.ingredient_farm_intakes(lot_id,grower_name,origin_place,source_reference,received_on)
   values(lot,supplier_name,origin_place,pickup.weighment_reference,received);
 end if;
 insert into public.harvest_warehouse_receipts(pickup_id,buyer_id,warehouse_id,lot_id,batch_reference,crop,quantity_kg,weighment_reference,best_before,received_on,receipt_reference,receipt_note,recorded_by)
 values(target_pickup,enquiry.buyer_id,target_warehouse,lot,batch_name,enquiry.crop,pickup.net_kg,pickup.weighment_reference,expiry,received,btrim(receipt_ref),btrim(note),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(enquiry.buyer_id,actor,'warehouse.harvest_received');
 return target_pickup;
end $$;

create function food_identity.link_warehouse_receipt(target_pickup uuid,target_listing uuid,confirmed boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare r public.harvest_warehouse_receipts%rowtype; actor uuid; lot uuid; supplier_name text; origin_place text;
begin
 select * into r from public.harvest_warehouse_receipts where pickup_id=target_pickup;
 perform 1 from public.organisations where id=r.buyer_id for update;
 actor:=food_identity.require_team_role(r.buyer_id,array['owner','manager']);
 select * into r from public.harvest_warehouse_receipts where pickup_id=target_pickup for update;
 if confirmed is distinct from true then raise exception 'Confirm physical quantity and condition' using errcode='22023'; end if;
 if not exists(select 1 from public.ingredient_listings where id=target_listing and organisation_id=r.buyer_id and lower(btrim(name))=lower(btrim(r.crop))) then
  raise exception 'Owned matching ingredient listing required' using errcode='42501';
 end if;
 if r.lot_id is not null then
  if exists(select 1 from public.ingredient_stock_lots where id=r.lot_id and listing_id=target_listing) then return r.lot_id; end if;
  raise exception 'Receipt already linked' using errcode='55000';
 end if;
 if not exists(select 1 from public.buyer_warehouses where id=coalesce(r.current_warehouse_id,r.warehouse_id) and closed_at is null) then raise exception 'Active warehouse required' using errcode='55000'; end if;
 if exists(select 1 from public.ingredient_stock_lots where listing_id=target_listing and batch_reference=r.batch_reference) then raise exception 'Batch already exists' using errcode='22023'; end if;
 lot:=food_identity.record_ingredient_lot(target_listing,r.batch_reference,r.quantity_kg,r.best_before);
 select o.name,h.collection_place into supplier_name,origin_place from public.harvest_pickups p join public.harvest_enquiries e on e.id=p.enquiry_id join public.organisations o on o.id=e.supplier_id join public.harvest_offers h on h.id=e.offer_id where p.id=r.pickup_id;
 insert into public.ingredient_farm_intakes(lot_id,grower_name,origin_place,source_reference,received_on)
 values(lot,supplier_name,origin_place,r.weighment_reference,r.received_on);
 update public.harvest_warehouse_receipts set lot_id=lot,linked_later_at=now() where pickup_id=r.pickup_id;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(r.buyer_id,actor,'warehouse.receipt_linked');
 return lot;
end $$;
create function food_identity.move_warehouse_receipt(target_pickup uuid,movement_key uuid,source_warehouse uuid,destination_warehouse uuid,document_ref text,observation text,confirmed boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare r public.harvest_warehouse_receipts%rowtype; actor uuid; old public.harvest_warehouse_movements%rowtype; lot public.ingredient_stock_lots%rowtype;
begin
 select * into r from public.harvest_warehouse_receipts where pickup_id=target_pickup;
 perform 1 from public.organisations where id=r.buyer_id for update;
 actor:=food_identity.require_team_role(r.buyer_id,array['owner','manager']);
 select * into r from public.harvest_warehouse_receipts where pickup_id=target_pickup for update;
 if confirmed is distinct from true or movement_key is null or document_ref is null or char_length(btrim(document_ref)) not between 3 and 120 or observation is null or char_length(btrim(observation)) not between 3 and 500 then raise exception 'Confirm completed physical transfer with evidence' using errcode='22023'; end if;
 select * into old from public.harvest_warehouse_movements where id=movement_key;
 if found then
  if old.pickup_id=r.pickup_id and old.from_warehouse_id=source_warehouse and old.to_warehouse_id=destination_warehouse and old.reference=upper(btrim(document_ref)) and old.note=btrim(observation) then return old.id; end if;
  raise exception 'Movement key already used' using errcode='22023';
 end if;
 if source_warehouse is distinct from coalesce(r.current_warehouse_id,r.warehouse_id) or source_warehouse is not distinct from destination_warehouse then raise exception 'Warehouse location changed or destination is unchanged' using errcode='55000'; end if;
 if not exists(select 1 from public.buyer_warehouses where id=destination_warehouse and organisation_id=r.buyer_id and closed_at is null) then raise exception 'Active destination in same organisation required' using errcode='42501'; end if;
 if r.lot_id is not null then
  select * into lot from public.ingredient_stock_lots where id=r.lot_id for update;
  if lot.status is distinct from 'hold' or lot.quantity_kg<>r.quantity_kg or lot.processed_kg<>0 or exists(select 1 from public.ingredient_stock_allocations where lot_id=lot.id) then
   raise exception 'Only intact held, never allocated batches may move' using errcode='55000';
  end if;
 end if;
 insert into public.harvest_warehouse_movements(id,pickup_id,buyer_id,from_warehouse_id,to_warehouse_id,quantity_kg,reference,note,moved_by) values(movement_key,r.pickup_id,r.buyer_id,source_warehouse,destination_warehouse,r.quantity_kg,upper(btrim(document_ref)),btrim(observation),actor);
 update public.harvest_warehouse_receipts set current_warehouse_id=destination_warehouse where pickup_id=r.pickup_id;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(r.buyer_id,actor,'warehouse.receipt_moved');
 return movement_key;
end $$;
create function food_identity.guard_warehouse_location_close() returns trigger language plpgsql set search_path='' as $$
begin
 if new.closed_at is not null and old.closed_at is null and exists(select 1 from public.harvest_warehouse_receipts where current_warehouse_id=new.id) then raise exception 'Warehouse holds relocated receipts' using errcode='55000'; end if;
 return new;
end $$;
create trigger guard_warehouse_location_close before update of closed_at on public.buyer_warehouses for each row execute function food_identity.guard_warehouse_location_close();
revoke all on function food_identity.guard_warehouse_location_close() from public,anon,authenticated;
create function public.link_warehouse_receipt(target_pickup uuid,target_listing uuid,confirmed boolean) returns uuid language sql set search_path='' as $$select food_identity.link_warehouse_receipt(target_pickup,target_listing,confirmed)$$;
create function public.move_warehouse_receipt(target_pickup uuid,movement_key uuid,source_warehouse uuid,destination_warehouse uuid,document_ref text,observation text,confirmed boolean) returns uuid language sql set search_path='' as $$select food_identity.move_warehouse_receipt(target_pickup,movement_key,source_warehouse,destination_warehouse,document_ref,observation,confirmed)$$;
revoke all on function public.link_warehouse_receipt(uuid,uuid,boolean),food_identity.link_warehouse_receipt(uuid,uuid,boolean),public.move_warehouse_receipt(uuid,uuid,uuid,uuid,text,text,boolean),food_identity.move_warehouse_receipt(uuid,uuid,uuid,uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.link_warehouse_receipt(uuid,uuid,boolean),food_identity.link_warehouse_receipt(uuid,uuid,boolean),public.move_warehouse_receipt(uuid,uuid,uuid,uuid,text,text,boolean),food_identity.move_warehouse_receipt(uuid,uuid,uuid,uuid,text,text,boolean) to authenticated;
