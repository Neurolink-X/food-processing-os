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
    perform public.save_business_profile(org_id,0,'PO Supplier ' || supplier_number,'supplier','Kanpur','Uttar Pradesh');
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
    perform set_config('po.offer' || supplier_number,offer_id::text,true);
    perform set_config('po.supplier' || supplier_number,org_id::text,true);
  end loop;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('po.buyer',public.create_organisation('PO Buyer')::text,true);
select set_config('stock.request1',public.request_ingredient_quote(current_setting('po.buyer')::uuid,current_setting('po.offer2')::uuid,
  10,'Kanpur',current_date+10,'First order sample required')::text,true);
select set_config('stock.request2',public.request_ingredient_quote(current_setting('po.buyer')::uuid,current_setting('po.offer2')::uuid,
  10,'Kanpur',current_date+10,'Second order no sample requested')::text,true);
select public.advance_ingredient_sample(current_setting('stock.request1')::uuid,'requested',null);

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.quote_ingredient_request(current_setting('stock.request1')::uuid,11,20,5,current_date+5,'Delivery terms recorded');
select public.quote_ingredient_request(current_setting('stock.request2')::uuid,11,20,5,current_date+5,'Delivery terms recorded');
select public.advance_ingredient_sample(current_setting('stock.request1')::uuid,'dispatched','SAMPLE-A');
select public.set_ingredient_quality_reviewer(current_setting('po.supplier2')::uuid,
  'c16f003e-70ea-4cad-ab67-27413a342112',true);
select set_config('stock.first',public.record_ingredient_lot(current_setting('po.offer2')::uuid,'EARLY',6,current_date+11)::text,true);
select set_config('stock.second',public.record_ingredient_lot(current_setting('po.offer2')::uuid,'LATE',9,current_date+20)::text,true);
select set_config('stock.short',public.record_ingredient_lot(current_setting('po.offer2')::uuid,'SHORT-DATED',50,current_date+5)::text,true);
select public.release_ingredient_lot(current_setting('stock.short')::uuid,'SYNTHETIC-QA','Synthetic review');

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$
begin
  begin
    perform public.finish_ingredient_request(current_setting('stock.request1')::uuid,1);
    raise exception 'Unapproved sample allowed order issue';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
select public.advance_ingredient_sample(current_setting('stock.request1')::uuid,'approved','Sample matched the requested specification.');
select public.finish_ingredient_request(current_setting('stock.request1')::uuid,1);
select public.finish_ingredient_request(current_setting('stock.request2')::uuid,1);
select set_config('stock.order1',(select id::text from public.ingredient_purchase_orders where rfq_id=current_setting('stock.request1')::uuid),true);
select set_config('stock.order2',(select id::text from public.ingredient_purchase_orders where rfq_id=current_setting('stock.request2')::uuid),true);

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$
begin
  begin
    perform public.reserve_ingredient_stock(current_setting('stock.order1')::uuid,true,gen_random_uuid());
    raise exception 'Held or short-dated stock was reserved';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
select public.release_ingredient_lot(current_setting('stock.first')::uuid,'SYNTHETIC-QA','Synthetic review');
select public.release_ingredient_lot(current_setting('stock.second')::uuid,'SYNTHETIC-QA','Synthetic review');
select public.record_farm_intake(current_setting('stock.first')::uuid,'Test FPO','Kanpur','WEIGH-001',current_date-1);
select public.record_farm_intake(current_setting('stock.second')::uuid,'Test grower','Unnao','WEIGH-002',current_date-1);

select set_config('trace.blend',public.record_ingredient_processing(current_setting('po.offer2')::uuid,
  'SYNTH-BLEND',6,current_date+11,'Blend provenance test',
  jsonb_build_object(current_setting('stock.first'),6,current_setting('stock.second'),1))::text,true);
do $$
begin
  if not exists (select 1 from public.ingredient_stock_lots where id=current_setting('trace.blend')::uuid and status='hold')
    or (select count(*) from public.ingredient_processing_inputs where output_lot_id=current_setting('trace.blend')::uuid) <> 2
    then raise exception 'Output lot or multi-source genealogy missing'; end if;
  begin
    perform public.record_ingredient_processing(current_setting('po.offer2')::uuid,
      'SYNTH-OVERDRAW',1,current_date+11,'Test excessive use',jsonb_build_object(current_setting('stock.first'),1));
    raise exception 'Consumed input was reused';
  exception when object_not_in_prerequisite_state then null;
  end;
  if exists (select 1 from public.ingredient_stock_lots where batch_reference='SYNTH-OVERDRAW') then
    raise exception 'Failed run left partial output';
  end if;
end $$;
select public.release_ingredient_lot(current_setting('trace.blend')::uuid,'TRACE-QA-1','Synthetic release');
select set_config('trace.pack',public.record_ingredient_processing(current_setting('po.offer2')::uuid,
  'SYNTH-PACK',4.5,current_date+11,'Downstream repacking',
  jsonb_build_object(current_setting('trace.blend'),5))::text,true);
select public.release_ingredient_lot(current_setting('trace.pack')::uuid,'TRACE-QA-2','Synthetic release');

select set_config('trace.reservation',gen_random_uuid()::text,true);
select public.reserve_ingredient_stock(current_setting('stock.order1')::uuid,true,current_setting('trace.reservation')::uuid);
do $$
begin
  if exists (select 1 from public.ingredient_stock_allocations where reservation_id=current_setting('trace.reservation')::uuid
    and lot_id=current_setting('stock.first')::uuid)
    or not exists (select 1 from public.ingredient_stock_allocations where reservation_id=current_setting('trace.reservation')::uuid
    and lot_id=current_setting('trace.pack')::uuid and quantity_kg=4.5)
  then raise exception 'Reservation ignored the processed balance'; end if;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('trace.transfer',public.report_ingredient_bank_transfer(current_setting('stock.order1')::uuid,
  gen_random_uuid(),'TRACE-REF-0001','Synthetic delivery address, Kanpur 208001')::text,true);

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.review_ingredient_bank_transfer(current_setting('trace.transfer')::uuid,'confirmed',135,'Synthetic ledger checked');
select public.dispatch_ingredient_order(current_setting('stock.order1')::uuid,'Test carrier','TRACE-SHIP-01');
select set_config('trace.recall',public.open_ingredient_recall(current_setting('stock.first')::uuid,'Synthetic upstream batch recall')::text,true);
do $$
begin
  if public.open_ingredient_recall(current_setting('stock.first')::uuid,'Synthetic upstream batch recall')
    is distinct from current_setting('trace.recall')::uuid then raise exception 'Recall retry duplicated state'; end if;
  if (select count(*) from public.ingredient_recalled_lots where recall_id=current_setting('trace.recall')::uuid) <> 3
    or not exists (select 1 from public.ingredient_stock_lots where id=current_setting('trace.pack')::uuid and status='hold')
    or not exists (select 1 from public.ingredient_stock_lots where id=current_setting('stock.second')::uuid and status='available')
    then raise exception 'Recall did not traverse both generations correctly'; end if;
  begin
    perform public.release_ingredient_lot(current_setting('trace.pack')::uuid,'TRACE-RELEASE','Attempted re-release');
    raise exception 'Recalled input descendant was released';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$
begin
  if not exists (select 1 from public.ingredient_order_recall_notices where order_id=current_setting('stock.order1')::uuid
    and shipment_recorded and 'SYNTH-PACK'=any(affected_batches))
    or exists (select 1 from public.ingredient_order_recall_notices where order_id=current_setting('stock.order2')::uuid)
    or exists (select 1 from public.ingredient_farm_intakes where lot_id=current_setting('stock.first')::uuid)
    then raise exception 'Recall impact or supplier privacy failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342115',true);
do $$
begin
  if exists (select 1 from public.ingredient_order_recall_notices where order_id=current_setting('stock.order1')::uuid)
    then raise exception 'Unaffiliated user saw the recall notice'; end if;
end $$;
-- Only the affected buyer may acknowledge; first acknowledgement remains immutable.
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$ begin
 begin
  perform public.acknowledge_ingredient_recall(current_setting('trace.recall')::uuid,current_setting('stock.order1')::uuid,'Supplier cannot acknowledge');
  raise exception 'Supplier acknowledged on behalf of buyer';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$ declare first_at timestamptz; begin
 first_at:=public.acknowledge_ingredient_recall(current_setting('trace.recall')::uuid,current_setting('stock.order1')::uuid,'Notice received; affected batch isolated');
 if first_at is null or first_at is distinct from public.acknowledge_ingredient_recall(current_setting('trace.recall')::uuid,current_setting('stock.order1')::uuid,'Notice received; affected batch isolated') then raise exception 'Ack retry failed'; end if;
 begin
  perform public.acknowledge_ingredient_recall(current_setting('trace.recall')::uuid,current_setting('stock.order1')::uuid,'Changed note');
  raise exception 'Ack overwritten';
 exception when object_not_in_prerequisite_state then null; end;
 begin
  perform public.acknowledge_ingredient_recall(current_setting('trace.recall')::uuid,current_setting('stock.order2')::uuid,'Unrelated order');
  raise exception 'Unaffected order acknowledged';
 exception when insufficient_privilege then null; end;
 if (select count(*) from public.ingredient_order_recall_notices where order_id=current_setting('stock.order1')::uuid and acknowledged_at=first_at)<>1 then raise exception 'Acknowledgement not recorded'; end if;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$ begin
 if not exists(select 1 from public.ingredient_order_recall_notices where order_id=current_setting('stock.order1')::uuid and acknowledged_at is not null) then raise exception 'Supplier cannot see acknowledgement'; end if;
 if not exists(select 1 from public.ingredient_stock_lots where id=current_setting('trace.pack')::uuid and status='hold') then raise exception 'Acknowledgement released stock'; end if;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342115',true);
do $$ begin
 begin
  perform public.acknowledge_ingredient_recall(current_setting('trace.recall')::uuid,current_setting('stock.order1')::uuid,'Unaffiliated user');
  raise exception 'Unaffiliated user acknowledged';
 exception when insufficient_privilege then null; end;
 if exists(select 1 from public.ingredient_order_recall_notices where order_id=current_setting('stock.order1')::uuid) then raise exception 'Unaffiliated user saw acknowledgement'; end if;
end $$;
reset role;
select 'farm processing traceability assertions passed' as result;
rollback;
