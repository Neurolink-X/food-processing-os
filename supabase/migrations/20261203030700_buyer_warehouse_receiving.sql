-- Buyer-side physical receipt, independent of commercial payment and quality release.
create table public.buyer_warehouses (
 id uuid primary key, organisation_id uuid not null references public.organisations(id),
 name text not null check(char_length(name) between 2 and 120),
 address text not null check(char_length(address) between 10 and 500),
 created_at timestamptz not null default now(), closed_at timestamptz,
 unique(organisation_id,id)
);
create index buyer_warehouses_org_idx on public.buyer_warehouses(organisation_id,name);
create table public.harvest_warehouse_receipts (
 pickup_id uuid primary key references public.harvest_pickups(id),
 buyer_id uuid not null references public.organisations(id),
 warehouse_id uuid not null,
 lot_id uuid unique references public.ingredient_stock_lots(id),
 batch_reference text not null check(char_length(batch_reference) between 2 and 80),
 crop text not null, quantity_kg numeric(12,3) not null check(quantity_kg>0),
 weighment_reference text not null, best_before date not null check(isfinite(best_before)),
 received_on date not null check(isfinite(received_on)),
 receipt_reference text not null check(char_length(receipt_reference) between 3 and 120),
 receipt_note text not null check(char_length(receipt_note) between 3 and 500),
 recorded_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
 foreign key(buyer_id,warehouse_id) references public.buyer_warehouses(organisation_id,id),
 unique(buyer_id,batch_reference)
);
create index harvest_warehouse_receipts_buyer_idx on public.harvest_warehouse_receipts(buyer_id,created_at desc,pickup_id);
alter table public.buyer_warehouses enable row level security;
alter table public.harvest_warehouse_receipts enable row level security;
revoke all on public.buyer_warehouses,public.harvest_warehouse_receipts from public,anon,authenticated;
grant select on public.buyer_warehouses,public.harvest_warehouse_receipts to authenticated;
create policy buyer_warehouse_read on public.buyer_warehouses for select to authenticated using (
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=buyer_warehouses.organisation_id and m.user_id=(select auth.uid()))
);
create policy harvest_warehouse_receipt_read on public.harvest_warehouse_receipts for select to authenticated using (
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=harvest_warehouse_receipts.buyer_id and m.user_id=(select auth.uid()))
);
create function food_identity.save_buyer_warehouse(target_org uuid, warehouse_key uuid, warehouse_name text, warehouse_address text, should_close boolean)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid; previous public.buyer_warehouses%rowtype;
begin
 perform 1 from public.organisations where id=target_org for update;
 actor:=food_identity.require_team_role(target_org,array['owner','manager']);
 if warehouse_key is null or should_close is null then raise exception 'Warehouse operation required' using errcode='22023'; end if;
 select * into previous from public.buyer_warehouses where id=warehouse_key;
 if should_close then
  if previous.organisation_id is distinct from target_org then raise exception 'Warehouse unavailable' using errcode='42501'; end if;
  if previous.closed_at is not null then return; end if;
  if exists(select 1 from public.harvest_warehouse_receipts where warehouse_id=warehouse_key) then
   raise exception 'Warehouse has receipt records; relocation is required before closing' using errcode='55000';
  end if;
  update public.buyer_warehouses set closed_at=now() where id=warehouse_key;
 else
  if previous.id is not null then
   if previous.organisation_id=target_org and previous.name=btrim(warehouse_name) and previous.address=btrim(warehouse_address) then return; end if;
   raise exception 'Warehouse key already used' using errcode='22023';
  end if;
  insert into public.buyer_warehouses(id,organisation_id,name,address) values(warehouse_key,target_org,btrim(warehouse_name),btrim(warehouse_address));
 end if;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(target_org,actor,case when should_close then 'warehouse.closed' else 'warehouse.created' end);
end $$;
create function food_identity.receive_harvest_at_warehouse(target_pickup uuid,target_warehouse uuid,target_listing uuid,batch text,expiry date,received date,receipt_ref text,note text)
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
   and ((target_listing is null and previous.lot_id is null) or exists(select 1 from public.ingredient_stock_lots where id=previous.lot_id and listing_id=target_listing))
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
create function public.save_buyer_warehouse(target_org uuid,warehouse_key uuid,warehouse_name text,warehouse_address text,should_close boolean)
returns void language sql set search_path='' as $$select food_identity.save_buyer_warehouse(target_org,warehouse_key,warehouse_name,warehouse_address,should_close)$$;
create function public.receive_harvest_at_warehouse(target_pickup uuid,target_warehouse uuid,target_listing uuid,batch text,expiry date,received date,receipt_ref text,note text)
returns uuid language sql set search_path='' as $$select food_identity.receive_harvest_at_warehouse(target_pickup,target_warehouse,target_listing,batch,expiry,received,receipt_ref,note)$$;
revoke all on function public.save_buyer_warehouse(uuid,uuid,text,text,boolean),food_identity.save_buyer_warehouse(uuid,uuid,text,text,boolean),public.receive_harvest_at_warehouse(uuid,uuid,uuid,text,date,date,text,text),food_identity.receive_harvest_at_warehouse(uuid,uuid,uuid,text,date,date,text,text) from public,anon,authenticated;
grant execute on function public.save_buyer_warehouse(uuid,uuid,text,text,boolean),food_identity.save_buyer_warehouse(uuid,uuid,text,text,boolean),public.receive_harvest_at_warehouse(uuid,uuid,uuid,text,date,date,text,text),food_identity.receive_harvest_at_warehouse(uuid,uuid,uuid,text,date,date,text,text) to authenticated;
