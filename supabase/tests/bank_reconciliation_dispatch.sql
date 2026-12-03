begin;

insert into auth.users (id,aud,role,email,email_confirmed_at)
select ('c16f003e-70ea-4cad-ab67-27413a34211' || n)::uuid,
  'authenticated','authenticated','po-test-' || n || '@example.invalid', now()
from generate_series(1,5) as n;
insert into food_identity.business_reviewers values ('c16f003e-70ea-4cad-ab67-27413a342114');

insert into food_identity.platform_admins values ('c16f003e-70ea-4cad-ab67-27413a342114');
set local role authenticated;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select set_config('commission.fee',gen_random_uuid()::text,true);
select public.record_platform_fee(current_setting('commission.fee')::uuid,'commission','synthetic_fixture',(now() at time zone 'Asia/Kolkata')::date,5,'Synthetic commission terms');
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
select set_config('stock.key',gen_random_uuid()::text,true);
select public.reserve_ingredient_stock(current_setting('stock.order1')::uuid,true,current_setting('stock.key')::uuid);

do $$
begin
  begin
    perform public.dispatch_ingredient_order(current_setting('stock.order1')::uuid,'Test Carrier','TRACK-1001');
    raise exception 'Unpaid dispatch succeeded';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;

select public.propose_order_upi(current_setting('stock.order1')::uuid,'fixture@invalid','Synthetic payee');
select public.propose_order_upi(current_setting('stock.order1')::uuid,'fixture@invalid','Synthetic payee');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$begin
 if exists(select 1 from public.ingredient_order_upi where order_id=current_setting('stock.order1')::uuid) then raise exception 'Unapproved UPI visible';end if;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select public.review_order_upi(current_setting('stock.order1')::uuid,'approved','Synthetic independent check');
select public.assign_order_commission(current_setting('stock.order1')::uuid,current_setting('commission.fee')::uuid,'SYNTHETIC-AGREEMENT');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.accept_order_commission(current_setting('stock.order1')::uuid);
select public.accept_order_commission(current_setting('stock.order1')::uuid);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$begin
 if not exists(select 1 from public.ingredient_order_upi where order_id=current_setting('stock.order1')::uuid and decision='approved') then raise exception 'Approved payee not visible';end if;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('transfer.report',gen_random_uuid()::text,true);
select public.report_ingredient_bank_transfer(current_setting('stock.order1')::uuid,current_setting('transfer.report')::uuid,
  'test-ref-1001','Test buyer address, Kanpur 208001');
select public.report_ingredient_bank_transfer(current_setting('stock.order1')::uuid,current_setting('transfer.report')::uuid,
  'TEST-REF-1001','Test buyer address, Kanpur 208001');
do $$
begin
  if (select count(*) from public.ingredient_bank_transfer_reports where order_id=current_setting('stock.order1')::uuid
    and status='pending') <> 1 then raise exception 'Report retry or pending state failed'; end if;
  begin
    perform public.review_ingredient_bank_transfer(current_setting('transfer.report')::uuid,'confirmed',135,'Own transfer');
    raise exception 'Buyer confirmed payment';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$
begin
  begin
    perform public.review_ingredient_bank_transfer(current_setting('transfer.report')::uuid,'confirmed',134.99,'Amount mismatch');
    raise exception 'Underpayment confirmed';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.dispatch_ingredient_order(current_setting('stock.order1')::uuid,'Test Carrier','TRACK-1001');
    raise exception 'Pending payment allowed dispatch';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
select public.review_ingredient_bank_transfer(current_setting('transfer.report')::uuid,'confirmed',135,'Bank ledger reconciled');
select public.review_ingredient_bank_transfer(current_setting('transfer.report')::uuid,'confirmed',135,'Bank ledger reconciled');
do $$begin
 if (select count(*) from public.ingredient_bank_transfer_reports where order_id=current_setting('stock.order1')::uuid and status='confirmed')<>1 then raise exception 'Confirmation replay created duplicate credit';end if;
end$$;
do $$begin
 if not exists(select 1 from public.ingredient_order_commissions where order_id=current_setting('stock.order1')::uuid and goods_inr=110 and commission_inr=5.50 and accrued_at is not null and transfer_id=current_setting('transfer.report')::uuid) then raise exception 'Commission accrual mismatch';end if;
end$$;
select public.set_ingredient_lot_state(current_setting('stock.first')::uuid,'hold','Do not dispatch this lot');
do $$
begin
  begin
    perform public.dispatch_ingredient_order(current_setting('stock.order1')::uuid,'Test Carrier','TRACK-1001');
    raise exception 'Held batch dispatched';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
do $$
begin
  if not exists (
    select 1 from public.ingredient_lot_releases where lot_id=current_setting('stock.first')::uuid
      and withdrawn_at is not null and withdrawal_note='Do not dispatch this lot'
  ) then raise exception 'Hold failed to withdraw previous quality release'; end if;
end $$;
select public.release_ingredient_lot(current_setting('stock.first')::uuid,'SYNTHETIC-QA-R2','Synthetic hold cleared');
reset role;
update public.ingredient_stock_lots set best_before=current_date-1 where id=current_setting('stock.first')::uuid;
set local role authenticated;
do $$
begin
  begin
    perform public.dispatch_ingredient_order(current_setting('stock.order1')::uuid,'Test Carrier','TRACK-1001');
    raise exception 'Expired batch dispatched';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
reset role;
update public.ingredient_stock_lots set best_before=current_date+11 where id=current_setting('stock.first')::uuid;
set local role authenticated;
select public.dispatch_ingredient_order(current_setting('stock.order1')::uuid,'Test Carrier','TRACK-1001');
select public.dispatch_ingredient_order(current_setting('stock.order1')::uuid,'Test Carrier','TRACK-1001');
do $$
begin
  if (select count(*) from public.ingredient_shipments where order_id=current_setting('stock.order1')::uuid) <> 1
    then raise exception 'Dispatch retry failed'; end if;
  begin
    perform public.reserve_ingredient_stock(current_setting('stock.order1')::uuid,false,current_setting('stock.key')::uuid);
    raise exception 'Dispatched stock was released';
  exception when object_not_in_prerequisite_state then null;
  end;
  begin
    perform public.reserve_ingredient_stock(current_setting('stock.order2')::uuid,true,gen_random_uuid());
    raise exception 'Dispatched stock could be sold twice';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;

select set_config('shipment.event',gen_random_uuid()::text,true);
select set_config('shipment.observed',now()::text,true);
select public.record_shipment_observation(current_setting('shipment.event')::uuid,current_setting('stock.order1')::uuid,'temperature',current_setting('shipment.observed')::timestamptz,'Synthetic location','FIXTURE-LOGGER','Synthetic observation',4.25);
select public.record_shipment_observation(current_setting('shipment.event')::uuid,current_setting('stock.order1')::uuid,'temperature',current_setting('shipment.observed')::timestamptz,'Synthetic location','FIXTURE-LOGGER','Synthetic observation',4.25);
do $$ begin
 if (select count(*) from public.ingredient_shipment_observations where order_id=current_setting('stock.order1')::uuid)<>1 then raise exception 'Duplicate observation';end if;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select public.confirm_ingredient_delivery(current_setting('stock.order1')::uuid);
select public.confirm_ingredient_delivery(current_setting('stock.order1')::uuid);
select set_config('transfer.duplicate',public.report_ingredient_bank_transfer(current_setting('stock.order2')::uuid,gen_random_uuid(),
  'TEST-REF-1001','Test buyer address, Kanpur 208001')::text,true);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$
begin
  if not exists (select 1 from public.ingredient_shipments where order_id=current_setting('stock.order1')::uuid
    and delivered_at is not null and reservation_id=current_setting('stock.key')::uuid)
    then raise exception 'Receipt and batch trace link missing'; end if;
  begin
    perform public.review_ingredient_bank_transfer(current_setting('transfer.duplicate')::uuid,'confirmed',135,'Reference already used');
    raise exception 'A confirmed reference was reused';
  exception when unique_violation then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342115',true);
do $$
begin
  if exists (select 1 from public.ingredient_shipments where order_id=current_setting('stock.order1')::uuid)
    or exists (select 1 from public.ingredient_bank_transfer_reports where order_id=current_setting('stock.order1')::uuid)
    then raise exception 'Private shipping or payment information leaked'; end if;
end $$;
reset role;
select 'bank reconciliation and dispatch assertions passed' as result;
rollback;
