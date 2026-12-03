begin;

insert into auth.users (id,aud,role,email,email_confirmed_at)
select ('c16f003e-70ea-4cad-ab67-27413a34211' || n)::uuid,
  'authenticated','authenticated','po-test-' || n || '@example.invalid', now()
from generate_series(1,5) as n;
insert into food_identity.business_reviewers values ('c16f003e-70ea-4cad-ab67-27413a342114');
insert into food_identity.platform_admins values ('c16f003e-70ea-4cad-ab67-27413a342114');

set local role authenticated;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select set_config('settlement.fee',gen_random_uuid()::text,true);
select public.record_platform_fee(current_setting('settlement.fee')::uuid,'commission','case_fixture',current_date,10,'Synthetic commission terms');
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
    perform public.save_business_profile(org_id,0,'PO Supplier ' || supplier_number,case when supplier_number=3 then 'manufacturer' else 'supplier' end,'Kanpur','Uttar Pradesh');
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

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select set_config('direct.offer',public.save_direct_offer(current_setting('po.offer2')::uuid,'b2c',0.5,30,1,3,'Kanpur',2,'Synthetic fixed offer',true)::text,true);
do $$begin
 begin perform public.save_direct_offer(current_setting('po.offer2')::uuid,'d2c',0.5,30,1,3,'Kanpur',2,'Not manufacturer',true);raise exception 'Non manufacturer D2C';exception when invalid_parameter_value then null;end;
end$$;
select public.set_ingredient_quality_reviewer(current_setting('po.supplier2')::uuid,'c16f003e-70ea-4cad-ab67-27413a342112',true);
select set_config('direct.lot',public.record_ingredient_lot(current_setting('po.offer2')::uuid,'DIRECT-LOT',3,current_date+10)::text,true);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
select set_config('direct.maker',public.save_direct_offer(current_setting('po.offer3')::uuid,'d2c',1,30,2,3,'Kanpur',2,'Synthetic maker offer',true)::text,true);
select public.set_ingredient_quality_reviewer(current_setting('po.supplier3')::uuid,'c16f003e-70ea-4cad-ab67-27413a342113',true);
select set_config('direct.makerlot',public.record_ingredient_lot(current_setting('po.offer3')::uuid,'MAKER-LOT',2,current_date+10)::text,true);
select public.release_ingredient_lot(current_setting('direct.makerlot')::uuid,'SYNTH-QA','Synthetic release');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select set_config('direct.mode',public.set_business_mode('b2c',(select revision from public.current_business_mode()),'Synthetic consumer mode')::text,true);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('direct.key',gen_random_uuid()::text,true);
do $$begin
 if public.direct_offer_detail(current_setting('direct.maker')::uuid) is not null then raise exception 'D2C offer exposed in B2C mode';end if;
 begin perform public.checkout_direct_offer(current_setting('po.buyer')::uuid,current_setting('direct.offer')::uuid,1,2,35,current_setting('direct.key')::uuid);raise exception 'Held stock accepted';exception when object_not_in_prerequisite_state then null;end;
 if exists(select 1 from public.ingredient_rfqs where id=current_setting('direct.key')::uuid) then raise exception 'Failed checkout left order';end if;
 begin perform public.checkout_direct_offer(current_setting('po.buyer')::uuid,current_setting('direct.maker')::uuid,1,1,35,gen_random_uuid());raise exception 'Disabled mode accepted';exception when object_not_in_prerequisite_state then null;end;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.release_ingredient_lot(current_setting('direct.lot')::uuid,'SYNTH-QA','Synthetic release');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select public.checkout_direct_offer(current_setting('po.buyer')::uuid,current_setting('direct.offer')::uuid,1,2,35,current_setting('direct.key')::uuid);
select public.checkout_direct_offer(current_setting('po.buyer')::uuid,current_setting('direct.offer')::uuid,1,2,35,current_setting('direct.key')::uuid);
select set_config('direct.order',(select id::text from public.ingredient_purchase_orders where rfq_id=current_setting('direct.key')::uuid),true);
do $$begin
 if (select sum(a.quantity_kg) from public.ingredient_stock_allocations a join public.ingredient_stock_reservations r on r.id=a.reservation_id where r.order_id=current_setting('direct.order')::uuid and r.released_at is null)<>1 then raise exception 'Atomic stock reservation missing';end if;
 begin perform public.checkout_direct_offer(current_setting('po.buyer')::uuid,current_setting('direct.offer')::uuid,1,1,18,gen_random_uuid());raise exception 'Wrong total accepted';exception when invalid_parameter_value then null;end;
 begin perform public.checkout_direct_offer(current_setting('po.buyer')::uuid,current_setting('direct.offer')::uuid,1,5,83,gen_random_uuid());raise exception 'Oversell accepted';exception when object_not_in_prerequisite_state then null;end;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.propose_order_upi(current_setting('direct.order')::uuid,'fixture@upi','Synthetic payee');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select public.review_order_upi(current_setting('direct.order')::uuid,'approved','Synthetic independent payee review');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('direct.transfer',public.report_ingredient_bank_transfer(current_setting('direct.order')::uuid,gen_random_uuid(),'DIRECT-PAY-01','Synthetic address Kanpur 208001')::text,true);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.review_ingredient_bank_transfer(current_setting('direct.transfer')::uuid,'confirmed',35,'Synthetic exact credit');
select public.dispatch_ingredient_order(current_setting('direct.order')::uuid,'Synthetic carrier','DIRECT-TRACK');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select public.confirm_ingredient_delivery(current_setting('direct.order')::uuid);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select public.set_business_mode('d2c',current_setting('direct.mode')::integer,'Synthetic D2C mode');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('direct.cancelkey',gen_random_uuid()::text,true);
select public.checkout_direct_offer(current_setting('po.buyer')::uuid,current_setting('direct.maker')::uuid,1,1,35,current_setting('direct.cancelkey')::uuid);
select set_config('direct.cancelorder',(select id::text from public.ingredient_purchase_orders where rfq_id=current_setting('direct.cancelkey')::uuid),true);
select public.cancel_direct_order(current_setting('direct.cancelorder')::uuid,'Synthetic unpaid cancellation');
select public.cancel_direct_order(current_setting('direct.cancelorder')::uuid,'Synthetic unpaid cancellation');
do $$begin
 if exists(select 1 from public.ingredient_stock_reservations where order_id=current_setting('direct.cancelorder')::uuid and released_at is null) then raise exception 'Cancellation retained inventory';end if;
 begin perform public.report_ingredient_bank_transfer(current_setting('direct.cancelorder')::uuid,gen_random_uuid(),'CANCEL-PAY','Synthetic address Kanpur');raise exception 'Cancelled order allowed payment';exception when object_not_in_prerequisite_state then null;end;
 if (public.organisation_finance_statement(current_setting('po.buyer')::uuid,1)->'totals'->>'unpaid_purchases')::numeric<>0 then raise exception 'Cancelled balance counted as payable';end if;
 begin perform public.cancel_direct_order(current_setting('direct.order')::uuid,'Paid order cancellation');raise exception 'Paid order cancelled';exception when object_not_in_prerequisite_state then null;end;
end$$;
select public.checkout_direct_offer(current_setting('po.buyer')::uuid,current_setting('direct.maker')::uuid,1,2,67,gen_random_uuid());
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342115',true);
do $$begin
 if exists(select 1 from public.ingredient_purchase_orders where id=current_setting('direct.order')::uuid) then raise exception 'Consumer order leaked';end if;
 begin perform public.checkout_direct_offer(current_setting('po.buyer')::uuid,current_setting('direct.maker')::uuid,1,1,35,gen_random_uuid());raise exception 'Outsider ordered for buyer';exception when insufficient_privilege then null;end;
end$$;
reset role;
rollback;
