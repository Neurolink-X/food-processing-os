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
select set_config('stock.rejected',public.request_ingredient_quote(current_setting('po.buyer')::uuid,current_setting('po.offer2')::uuid,10,'Kanpur',current_date+10,'Rejected sample fixture')::text,true);
select public.advance_ingredient_sample(current_setting('stock.rejected')::uuid,'requested',null);

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.quote_ingredient_request(current_setting('stock.request1')::uuid,11,20,5,current_date+5,'Delivery terms recorded');
select public.quote_ingredient_request(current_setting('stock.request2')::uuid,11,20,5,current_date+5,'Delivery terms recorded');
select public.advance_ingredient_sample(current_setting('stock.request1')::uuid,'dispatched','SAMPLE-A');
select public.quote_ingredient_request(current_setting('stock.rejected')::uuid,11,20,5,current_date+5,'Rejected sample terms');
select public.advance_ingredient_sample(current_setting('stock.rejected')::uuid,'dispatched','SAMPLE-REJECTED');
do $$begin
 begin
  perform public.record_ingredient_lot(current_setting('po.offer2')::uuid,'EXPIRED',10,current_date-2);
  raise exception 'Expired lot creation succeeded';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.record_ingredient_lot(current_setting('po.offer2')::uuid,'INVALID-QTY',0,current_date+20);
  raise exception 'Zero quantity lot accepted';
 exception when invalid_parameter_value then null;end;
end$$;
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
select public.advance_ingredient_sample(current_setting('stock.rejected')::uuid,'rejected','Synthetic quality rejection');
do $$begin
 begin
  perform public.finish_ingredient_request(current_setting('stock.rejected')::uuid,1);
  raise exception 'Rejected sample permitted purchase';
 exception when object_not_in_prerequisite_state then null;end;
 if exists(select 1 from public.ingredient_purchase_orders where rfq_id=current_setting('stock.rejected')::uuid) then raise exception 'Rejected sample left order';end if;
end$$;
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
do $$
begin
  begin
    perform public.set_ingredient_lot_state(current_setting('stock.first')::uuid,'available','Attempt to bypass review');
    raise exception 'Warehouse availability bypassed quality review';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
select public.set_ingredient_quality_reviewer(current_setting('po.supplier2')::uuid,
  'c16f003e-70ea-4cad-ab67-27413a342112',false);
do $$
begin
  begin
    perform public.release_ingredient_lot(current_setting('stock.first')::uuid,'SYNTHETIC-QA','Unassigned reviewer');
    raise exception 'Unassigned owner could approve a lot';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_ingredient_quality_reviewer(current_setting('po.supplier2')::uuid,
      'c16f003e-70ea-4cad-ab67-27413a342115',true);
    raise exception 'Outsider was assigned quality access';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.set_ingredient_quality_reviewer(current_setting('po.supplier2')::uuid,
  'c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.release_ingredient_lot(current_setting('stock.first')::uuid,'SYNTHETIC-QA','Synthetic review');
select public.release_ingredient_lot(current_setting('stock.second')::uuid,'SYNTHETIC-QA','Synthetic review');
select set_config('stock.key',gen_random_uuid()::text,true);
select public.reserve_ingredient_stock(current_setting('stock.order1')::uuid,true,current_setting('stock.key')::uuid);
do $$
begin
  if not exists (select 1 from public.ingredient_stock_allocations
    where reservation_id=current_setting('stock.key')::uuid and batch_reference='EARLY' and quantity_kg=6)
    or not exists (select 1 from public.ingredient_stock_allocations
    where reservation_id=current_setting('stock.key')::uuid and batch_reference='LATE' and quantity_kg=4)
    then raise exception 'FEFO quantities were incorrect'; end if;
  if public.reserve_ingredient_stock(current_setting('stock.order1')::uuid,true,gen_random_uuid())
    is distinct from current_setting('stock.key')::uuid then raise exception 'Duplicate reservation was created'; end if;
  begin
    perform public.reserve_ingredient_stock(current_setting('stock.order2')::uuid,true,gen_random_uuid());
    raise exception 'Second order oversold stock';
  exception when object_not_in_prerequisite_state then null;
  end;
  if exists (select 1 from public.ingredient_stock_reservations where order_id=current_setting('stock.order2')::uuid)
    then raise exception 'Failed reservation left partial state'; end if;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$
begin
  if (select count(*) from public.ingredient_stock_allocations where reservation_id=current_setting('stock.key')::uuid) <> 2
    or exists (select 1 from public.ingredient_stock_lots where id=current_setting('stock.first')::uuid)
    or exists (select 1 from public.ingredient_lot_releases where lot_id=current_setting('stock.first')::uuid)
    then raise exception 'Buyer reservation visibility or stock privacy failed'; end if;
  begin
    perform public.reserve_ingredient_stock(current_setting('stock.order1')::uuid,false,current_setting('stock.key')::uuid);
    raise exception 'Buyer released supplier stock';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342115',true);
do $$
begin
  if exists (select 1 from public.ingredient_stock_allocations where reservation_id=current_setting('stock.key')::uuid)
     or exists (select 1 from public.ingredient_samples where rfq_id=current_setting('stock.request1')::uuid)
    then raise exception 'Nonparticipant saw sample or allocation'; end if;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.reserve_ingredient_stock(current_setting('stock.order1')::uuid,false,current_setting('stock.key')::uuid);
select public.reserve_ingredient_stock(current_setting('stock.order1')::uuid,true,current_setting('stock.key')::uuid);
do $$
begin
  if exists (select 1 from public.ingredient_stock_reservations where order_id=current_setting('stock.order1')::uuid and released_at is null)
    then raise exception 'Stale replay re-reserved released stock'; end if;
end $$;
select public.reserve_ingredient_stock(current_setting('stock.order2')::uuid,true,gen_random_uuid());

reset role;
select 'sample and stock assertions passed' as result;
rollback;
