begin;

insert into auth.users (id,aud,role,email,email_confirmed_at)
select ('c16f003e-70ea-4cad-ab67-27413a34211' || n)::uuid,
  'authenticated','authenticated','po-test-' || n || '@example.invalid', now()
from generate_series(1,5) as n;
insert into food_identity.business_reviewers values ('c16f003e-70ea-4cad-ab67-27413a342114');

set local role authenticated;
do $$
declare
  supplier_number integer;
  org_id uuid;
  offer_id uuid;
  review_id uuid;
  evidence_id uuid;
begin
  for supplier_number in 2..3 loop
    perform set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a34211' || supplier_number,true);
    org_id := public.create_organisation('PO Supplier ' || supplier_number);
    perform public.save_business_profile(org_id,0,'PO Supplier ' || supplier_number,case when supplier_number = 2 then 'farmer_fpo' else 'supplier' end,'Kanpur','Uttar Pradesh');
    review_id := public.submit_business_review(org_id,1);
    perform set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
    perform public.decide_business_review(review_id,'approved','Synthetic profile checked');
    perform set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a34211' || supplier_number,true);
    evidence_id := public.submit_supplier_evidence(org_id,'Synthetic issuer','PO-TEST-' || supplier_number,current_date+20);
    offer_id := public.create_ingredient_listing(org_id,'PO Test Ingredient','Synthetic listing fixture',5,30);
    perform set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
    perform public.decide_supplier_evidence(evidence_id,'approved','Synthetic evidence checked');
    perform set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a34211' || supplier_number,true);
    perform public.set_ingredient_published(offer_id,true);
    perform set_config('harvest.evidence' || supplier_number,evidence_id::text,true);
    perform set_config('po.offer' || supplier_number,offer_id::text,true);
    perform set_config('po.supplier' || supplier_number,org_id::text,true);
  end loop;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('po.buyer',public.create_organisation('PO Buyer')::text,true);

select set_config('test.today',(now() at time zone 'Asia/Kolkata')::date::text,true);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select set_config('test.offer',public.publish_harvest(gen_random_uuid(),current_setting('po.supplier2')::uuid,
  'Synthetic pickup crop','Grade A','Kanpur',current_setting('test.today')::date,current_setting('test.today')::date+10,500,45)::text,true);
select set_config('test.centre',gen_random_uuid()::text,true);
select public.save_harvest_centre(current_setting('po.supplier2')::uuid,current_setting('test.centre')::uuid,
  'Synthetic collection centre','Test collection site, Kanpur',false);
select public.save_harvest_centre(current_setting('po.supplier2')::uuid,current_setting('test.centre')::uuid,
  'Synthetic collection centre','Test collection site, Kanpur',false);

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('po.buyer',public.create_organisation('Collection buyer')::text,true);
select set_config('test.first',public.request_harvest_enquiry(gen_random_uuid(),current_setting('test.offer')::uuid,
  current_setting('po.buyer')::uuid,200,'IN','Kanpur',current_setting('test.today')::date+2,'First collection test')::text,true);
select set_config('test.second',public.request_harvest_enquiry(gen_random_uuid(),current_setting('test.offer')::uuid,
  current_setting('po.buyer')::uuid,350,'IN','Kanpur',current_setting('test.today')::date+2,'Capacity test booking')::text,true);
select set_config('test.export',public.request_harvest_enquiry(gen_random_uuid(),current_setting('test.offer')::uuid,
  current_setting('po.buyer')::uuid,100,'AE','Jebel Ali',current_setting('test.today')::date+2,'Export collection guard')::text,true);

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.update_harvest_enquiry(current_setting('test.first')::uuid,'reply','Collection is available.');
select public.update_harvest_enquiry(current_setting('test.second')::uuid,'reply','Collection is available.');
select public.update_harvest_enquiry(current_setting('test.export')::uuid,'reply','Export request received.');
do $$
begin
  begin
    perform public.propose_harvest_pickup(current_setting('test.export')::uuid,gen_random_uuid(),
      current_setting('test.centre')::uuid,current_setting('test.today')::date);
    raise exception 'Export enquiry entered domestic pickup flow';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
select set_config('test.pick1',public.propose_harvest_pickup(current_setting('test.first')::uuid,gen_random_uuid(),
  current_setting('test.centre')::uuid,current_setting('test.today')::date)::text,true);
select set_config('test.pick2',public.propose_harvest_pickup(current_setting('test.second')::uuid,gen_random_uuid(),
  current_setting('test.centre')::uuid,current_setting('test.today')::date)::text,true);
select public.propose_harvest_pickup(current_setting('test.first')::uuid,current_setting('test.pick1')::uuid,
  current_setting('test.centre')::uuid,current_setting('test.today')::date);

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select public.advance_harvest_pickup(current_setting('test.pick1')::uuid,'confirmed',null,null,null);
select public.advance_harvest_pickup(current_setting('test.pick1')::uuid,'confirmed',null,null,null);
do $$
begin
  if exists (select 1 from public.harvest_collection_centres where id=current_setting('test.centre')::uuid)
    or not exists (select 1 from public.harvest_pickups where id=current_setting('test.pick1')::uuid
      and centre_address='Test collection site, Kanpur') then
    raise exception 'Collection centre privacy or buyer snapshot failed'; end if;
  begin
    perform public.advance_harvest_pickup(current_setting('test.pick2')::uuid,'confirmed',null,null,null);
    raise exception 'Pickup capacity overbooked';
  exception when object_not_in_prerequisite_state then null;
  end;
  begin
    perform public.update_harvest_enquiry(current_setting('test.first')::uuid,'close',null);
    raise exception 'Enquiry closed with an active pickup';
  exception when object_not_in_prerequisite_state then null;
  end;
  begin
    perform public.advance_harvest_pickup(current_setting('test.pick1')::uuid,'weighed',225,25,'BAD-ACTOR');
    raise exception 'Buyer recorded supplier weighment';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$
begin
  begin
    perform public.advance_harvest_pickup(current_setting('test.pick1')::uuid,'weighed',25,25,'BAD-WEIGHT');
    raise exception 'Invalid tare accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;
select public.advance_harvest_pickup(current_setting('test.pick1')::uuid,'weighed',225.125,25.125,'WEIGH-2026-01');
select public.advance_harvest_pickup(current_setting('test.pick2')::uuid,'cancelled',null,null,'Pickup could not fit capacity');
select public.save_harvest_centre(current_setting('po.supplier2')::uuid,current_setting('test.centre')::uuid,null,null,true);

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select public.advance_harvest_pickup(current_setting('test.pick1')::uuid,'accepted',null,null,'Received as weighed.');
select public.update_harvest_enquiry(current_setting('test.first')::uuid,'close',null);
do $$
begin
  if not exists (select 1 from public.harvest_pickups where id=current_setting('test.pick1')::uuid
    and status='accepted' and net_kg=200 and weighment_reference='WEIGH-2026-01')
    or not exists (select 1 from public.harvest_pickups where id=current_setting('test.pick2')::uuid and status='cancelled')
    then raise exception 'Weighment, cancellation or receipt failed'; end if;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342115',true);
do $$
begin
  if exists (select 1 from public.harvest_pickups where id=current_setting('test.pick1')::uuid)
    then raise exception 'Pickup information leaked'; end if;
end $$;
-- A supplier or unrelated tenant cannot receive buyer stock.
do $$ begin
 begin
  perform public.receive_harvest_at_warehouse(current_setting('test.pick1')::uuid,gen_random_uuid(),null,'BUYER-LOT',current_date+10,current_date,'RECEIPT-1','Synthetic receipt.');
  raise exception 'Unrelated actor received stock';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('test.warehouse',gen_random_uuid()::text,true);
select public.save_buyer_warehouse(current_setting('po.buyer')::uuid,current_setting('test.warehouse')::uuid,'Buyer warehouse','Synthetic buyer warehouse, Kanpur',false);
do $$ begin
 begin
  perform public.receive_harvest_at_warehouse(current_setting('test.pick2')::uuid,current_setting('test.warehouse')::uuid,null,'CANCELLED',current_setting('test.today')::date+10,current_setting('test.today')::date,'RECEIPT-2','Synthetic receipt.');
  raise exception 'Cancelled pickup created stock';
 exception when object_not_in_prerequisite_state then null; end;
 begin
  perform public.receive_harvest_at_warehouse(current_setting('test.pick1')::uuid,current_setting('test.warehouse')::uuid,current_setting('po.offer2')::uuid,'FOREIGN-LOT',current_setting('test.today')::date+10,current_setting('test.today')::date,'RECEIPT-2','Synthetic receipt.');
  raise exception 'Foreign listing accepted';
 exception when insufficient_privilege then null; end;
end $$;
select public.save_business_profile(current_setting('po.buyer')::uuid,0,'Collection buyer','manufacturer','Kanpur','Uttar Pradesh');
select set_config('test.buyer_listing',public.create_ingredient_listing(current_setting('po.buyer')::uuid,'Synthetic pickup crop','Synthetic buyer raw material',1,45)::text,true);
select public.receive_harvest_at_warehouse(current_setting('test.pick1')::uuid,current_setting('test.warehouse')::uuid,null,'BUYER-LOT',current_setting('test.today')::date+10,current_setting('test.today')::date,'RECEIPT-1','Synthetic receipt.');
select set_config('test.warehouse2',gen_random_uuid()::text,true);
select public.save_buyer_warehouse(current_setting('po.buyer')::uuid,current_setting('test.warehouse2')::uuid,'Second warehouse','Synthetic destination warehouse Kanpur',false);
select set_config('test.count',gen_random_uuid()::text,true);
select public.count_warehouse_receipt(current_setting('test.pick1')::uuid,current_setting('test.count')::uuid,current_setting('test.warehouse')::uuid,190,'Ten kg shortage observed');
select public.count_warehouse_receipt(current_setting('test.pick1')::uuid,current_setting('test.count')::uuid,current_setting('test.warehouse')::uuid,190,'Ten kg shortage observed');
do $$ begin
 if (select count(*) from public.harvest_warehouse_counts where pickup_id=current_setting('test.pick1')::uuid)<>1 then raise exception 'Duplicate count'; end if;
 begin
 perform public.link_warehouse_receipt(current_setting('test.pick1')::uuid,current_setting('test.buyer_listing')::uuid,true);
 raise exception 'Discrepant receipt linked'; exception when object_not_in_prerequisite_state then null; end;
 begin
 perform public.move_warehouse_receipt(current_setting('test.pick1')::uuid,gen_random_uuid(),current_setting('test.warehouse')::uuid,current_setting('test.warehouse2')::uuid,'MOVE-BLOCK','Discrepant batch',true);
 raise exception 'Discrepant receipt moved'; exception when object_not_in_prerequisite_state then null; end;
end $$;
select public.count_warehouse_receipt(current_setting('test.pick1')::uuid,gen_random_uuid(),current_setting('test.warehouse')::uuid,200,'Recount verified full quantity physically present.');
select set_config('test.move',gen_random_uuid()::text,true);
select public.move_warehouse_receipt(current_setting('test.pick1')::uuid,current_setting('test.move')::uuid,current_setting('test.warehouse')::uuid,current_setting('test.warehouse2')::uuid,'MOVE-1','Whole batch physically moved.',true);
select public.move_warehouse_receipt(current_setting('test.pick1')::uuid,current_setting('test.move')::uuid,current_setting('test.warehouse')::uuid,current_setting('test.warehouse2')::uuid,'MOVE-1','Whole batch physically moved.',true);
do $$ begin
 if (select count(*) from public.harvest_warehouse_movements where pickup_id=current_setting('test.pick1')::uuid)<>1 then raise exception 'Transfer retry duplicated movement'; end if;
 begin
 perform public.link_warehouse_receipt(current_setting('test.pick1')::uuid,current_setting('po.offer2')::uuid,true);
 raise exception 'Foreign listing linked';
 exception when insufficient_privilege then null; end;
 begin
 perform public.save_buyer_warehouse(current_setting('po.buyer')::uuid,current_setting('test.warehouse2')::uuid,null,null,true);
 raise exception 'Warehouse with transferred receipt closed';
 exception when object_not_in_prerequisite_state then null; end;
end $$;
select public.link_warehouse_receipt(current_setting('test.pick1')::uuid,current_setting('test.buyer_listing')::uuid,true);
select public.link_warehouse_receipt(current_setting('test.pick1')::uuid,current_setting('test.buyer_listing')::uuid,true);
select public.receive_harvest_at_warehouse(current_setting('test.pick1')::uuid,current_setting('test.warehouse')::uuid,null,'BUYER-LOT',current_setting('test.today')::date+10,current_setting('test.today')::date,'RECEIPT-1','Synthetic receipt.');
do $$ begin
 if not exists(select 1 from public.harvest_warehouse_receipts where pickup_id=current_setting('test.pick1')::uuid and warehouse_id=current_setting('test.warehouse')::uuid and current_warehouse_id=current_setting('test.warehouse2')::uuid and linked_later_at is not null) then raise exception 'Receipt provenance lost'; end if;
end $$;
do $$ begin
 if not exists(select 1 from public.harvest_warehouse_receipts r join public.ingredient_stock_lots l on l.id=r.lot_id join public.ingredient_farm_intakes i on i.lot_id=l.id where r.pickup_id=current_setting('test.pick1')::uuid and r.quantity_kg=200 and l.quantity_kg=200 and l.status='hold' and i.source_reference='WEIGH-2026-01') then raise exception 'Receipt not linked to held batch'; end if;
 if (select count(*) from public.harvest_warehouse_receipts where pickup_id=current_setting('test.pick1')::uuid)<>1 then raise exception 'Duplicate receipt'; end if;
 begin
  perform public.receive_harvest_at_warehouse(current_setting('test.pick1')::uuid,current_setting('test.warehouse')::uuid,null,'DIFFERENT',current_setting('test.today')::date+10,current_setting('test.today')::date,'RECEIPT-1','Synthetic receipt.');
  raise exception 'Changed replay accepted';
 exception when object_not_in_prerequisite_state then null; end;
 begin
  perform public.save_buyer_warehouse(current_setting('po.buyer')::uuid,current_setting('test.warehouse')::uuid,null,null,true);
  raise exception 'Warehouse with receipts closed';
 exception when object_not_in_prerequisite_state then null; end;
end $$;
select set_config('test.linked_lot',(select lot_id::text from public.harvest_warehouse_receipts where pickup_id=current_setting('test.pick1')::uuid),true);
select public.set_ingredient_quality_reviewer(current_setting('po.buyer')::uuid,'c16f003e-70ea-4cad-ab67-27413a342111',true);
select public.count_warehouse_receipt(current_setting('test.pick1')::uuid,gen_random_uuid(),current_setting('test.warehouse2')::uuid,199,'One kg shortage observed');
do $$ begin
 begin
 perform public.release_ingredient_lot(current_setting('test.linked_lot')::uuid,'TEST-QUALITY','Synthetic inspection');
 raise exception 'Discrepant batch released'; exception when object_not_in_prerequisite_state then null; end;
 if not exists(select 1 from public.ingredient_stock_lots where id=current_setting('test.linked_lot')::uuid and quantity_kg=200 and status='hold') then raise exception 'Count adjusted stock or released it'; end if;
end $$;
select public.count_warehouse_receipt(current_setting('test.pick1')::uuid,gen_random_uuid(),current_setting('test.warehouse2')::uuid,200,'Physical recount verified full batch');
select public.release_ingredient_lot(current_setting('test.linked_lot')::uuid,'TEST-QUALITY','Synthetic inspection');
do $$ begin
 begin
 perform public.move_warehouse_receipt(current_setting('test.pick1')::uuid,gen_random_uuid(),current_setting('test.warehouse2')::uuid,current_setting('test.warehouse')::uuid,'MOVE-RELEASED','Released batch',true);
 raise exception 'Released batch moved'; exception when object_not_in_prerequisite_state then null; end;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$ begin
 if exists(select 1 from public.harvest_warehouse_counts where pickup_id=current_setting('test.pick1')::uuid) or exists(select 1 from public.harvest_warehouse_movements where pickup_id=current_setting('test.pick1')::uuid) or exists(select 1 from public.harvest_warehouse_receipts where pickup_id=current_setting('test.pick1')::uuid) or exists(select 1 from public.buyer_warehouses where id=current_setting('test.warehouse')::uuid) then raise exception 'Buyer receipt leaked to supplier'; end if;
end $$;
reset role;
select 'FPO collection and warehouse receipt assertions passed' as result;
rollback;
