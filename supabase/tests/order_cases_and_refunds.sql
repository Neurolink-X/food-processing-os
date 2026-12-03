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
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select public.assign_order_commission(current_setting('stock.order1')::uuid,current_setting('settlement.fee')::uuid,'Synthetic commission agreement');

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$
begin
  begin
    perform public.reserve_ingredient_stock(current_setting('stock.order1')::uuid,true,gen_random_uuid());
    raise exception 'Held or short-dated stock was reserved';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
select public.accept_order_commission(current_setting('stock.order1')::uuid);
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
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('cases.first',gen_random_uuid()::text,true);
select public.open_ingredient_order_case(current_setting('stock.order1')::uuid,current_setting('cases.first')::uuid,'damage','Synthetic damaged package.');
select public.open_ingredient_order_case(current_setting('stock.order1')::uuid,current_setting('cases.first')::uuid,'damage','Synthetic damaged package.');
select set_config('cases.second',public.open_ingredient_order_case(current_setting('stock.order1')::uuid,
  gen_random_uuid(),'short_delivery','Synthetic short delivery.')::text,true);
select set_config('cases.third',public.open_ingredient_order_case(current_setting('stock.order1')::uuid,
  gen_random_uuid(),'other','Synthetic other issue.')::text,true);
select set_config('cases.other',public.open_ingredient_order_case(current_setting('stock.order2')::uuid,
  gen_random_uuid(),'delay','Synthetic delayed order.')::text,true);

do $$
begin
  if (select count(*) from public.ingredient_order_cases where id=current_setting('cases.first')::uuid) <> 1 then
    raise exception 'Case replay did not preserve a single row'; end if;
  begin
    perform public.open_ingredient_order_case(current_setting('stock.order1')::uuid,gen_random_uuid(),'recall','Synthetic unaffiliated recall.');
    raise exception 'Recall case allowed without an order notice';
  exception when object_not_in_prerequisite_state then null;
  end;
  begin
    perform public.advance_ingredient_order_case(current_setting('cases.first')::uuid,'refund_approved',80,null,'Self approval');
    raise exception 'Buyer approved its own refund';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.advance_ingredient_order_case(current_setting('cases.first')::uuid,'refund_approved',80,null,'Approved partial refund');
select public.advance_ingredient_order_case(current_setting('cases.first')::uuid,'refund_approved',80,null,'Approved partial refund');
do $$
begin
  begin
    perform public.advance_ingredient_order_case(current_setting('cases.second')::uuid,'refund_approved',55.01,null,'Above remaining credit');
    raise exception 'Cumulative refunds exceeded the reconciled credit';
  exception when object_not_in_prerequisite_state then null;
  end;
  begin
    perform public.advance_ingredient_order_case(current_setting('cases.other')::uuid,'refund_approved',1,null,'Order has no bank credit');
    raise exception 'Unpaid order allowed refund';
  exception when object_not_in_prerequisite_state then null;
  end;
  begin
    perform public.advance_ingredient_order_case(current_setting('cases.first')::uuid,'refund_sent',79,'REFUND-0001',null);
    raise exception 'Incorrect outgoing refund amount recorded';
  exception when invalid_parameter_value then null;
  end;
end $$;
select public.advance_ingredient_order_case(current_setting('cases.second')::uuid,'refund_approved',55,null,'Approved remaining credit');
select public.advance_ingredient_order_case(current_setting('cases.first')::uuid,'refund_sent',80,'REFUND-0001',null);
select public.advance_ingredient_order_case(current_setting('cases.first')::uuid,'refund_sent',80,'refund-0001',null);
do $$
begin
  begin
    perform public.advance_ingredient_order_case(current_setting('cases.second')::uuid,'refund_sent',55,'REFUND-0001',null);
    raise exception 'Refund reference was reused';
  exception when unique_violation then null;
  end;
  begin
    perform public.advance_ingredient_order_case(current_setting('cases.first')::uuid,'refund_confirmed',80,null,'Self confirmation');
    raise exception 'Supplier confirmed its own transfer';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.advance_ingredient_order_case(current_setting('cases.second')::uuid,'refund_sent',55,'REFUND-0002',null);

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$
begin
  begin
    perform public.advance_ingredient_order_case(current_setting('cases.first')::uuid,'refund_confirmed',79,null,'Wrong received amount');
    raise exception 'Short credit was recorded as received';
  exception when invalid_parameter_value then null;
  end;
end $$;
select public.advance_ingredient_order_case(current_setting('cases.first')::uuid,'refund_confirmed',80,null,'Bank ledger confirmed');
select public.advance_ingredient_order_case(current_setting('cases.second')::uuid,'refund_disputed',null,null,'Bank credit not found');
do $$begin
 begin perform public.record_dispute_review(current_setting('cases.second')::uuid,gen_random_uuid(),'investigating','Unauthorized review');raise exception 'Buyer reviewed own dispute';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select set_config('dispute.event',gen_random_uuid()::text,true);
do $$begin
 if not exists(select 1 from jsonb_array_elements(public.dispute_review_queue(1)) x where x->>'id'=current_setting('cases.second')) then raise exception 'Dispute queue missing case';end if;
 begin perform public.record_commission_settlement(current_setting('stock.order1')::uuid,10.99,'COMM-0001','Wrong credit');raise exception 'Commission mismatch accepted';exception when invalid_parameter_value then null;end;
end$$;
select public.record_commission_settlement(current_setting('stock.order1')::uuid,11,'COMM-0001','Synthetic exact commission receipt');
select public.record_commission_settlement(current_setting('stock.order1')::uuid,11,'COMM-0001','Synthetic exact commission receipt');
select public.record_dispute_review(current_setting('cases.second')::uuid,current_setting('dispute.event')::uuid,'investigating','Synthetic independent review');
select public.record_dispute_review(current_setting('cases.second')::uuid,current_setting('dispute.event')::uuid,'investigating','Synthetic independent review');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$begin
 if (select count(*) from public.ingredient_case_review_events where case_id=current_setting('cases.second')::uuid)<>1 then raise exception 'Dispute review missing or duplicate';end if;
 if (select status from public.ingredient_order_cases where id=current_setting('cases.second')::uuid)<>'refund_disputed' then raise exception 'Review changed financial status';end if;
end$$;
do $$
begin
  if (select sum(refund_amount_inr) from public.ingredient_order_cases where order_id=current_setting('stock.order1')::uuid
    and status in ('refund_confirmed','refund_disputed')) <> 135 then
    raise exception 'Refund records do not reconcile to approved credit'; end if;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$
begin
  begin
    perform public.advance_ingredient_order_case(current_setting('cases.third')::uuid,'refund_approved',0.01,null,'Dispute must stay committed');
    raise exception 'Disputed refund freed the refund limit';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
select public.advance_ingredient_order_case(current_setting('cases.third')::uuid,'resolved',null,null,'Replacement arranged outside refund');
do $$begin
 if not exists(select 1 from public.ingredient_commission_settlements where order_id=current_setting('stock.order1')::uuid and amount_inr=11) then raise exception 'Commission receipt missing';end if;
 if (public.organisation_finance_statement(current_setting('po.supplier2')::uuid,1)->'totals'->>'unpaid_sales')::numeric<>135 then raise exception 'Supplier receivables wrong';end if;
 if (public.organisation_finance_statement(current_setting('po.supplier2')::uuid,1)->'totals'->>'refund_payable')::numeric<>55 then raise exception 'Refund payable wrong';end if;
 begin perform public.record_credit_note(current_setting('cases.first')::uuid,'CREDIT-01',current_date,'Synthetic document');raise exception 'Credit note without invoice';exception when object_not_in_prerequisite_state then null;end;
end$$;
select public.record_ingredient_invoice(current_setting('stock.order1')::uuid,'SYNTH-INV',current_date,'commercial_invoice',null,null,null,'Uttar Pradesh','Synthetic supplier address','Synthetic buyer address',0,0,0,5,'SYNTH-INVOICE');
select public.record_credit_note(current_setting('cases.first')::uuid,'CREDIT-01',current_date,'Synthetic credit document');
select public.record_credit_note(current_setting('cases.first')::uuid,'CREDIT-01',current_date,'Synthetic credit document');
do $$begin
 begin perform public.record_credit_note(current_setting('cases.second')::uuid,'CREDIT-02',current_date,'Disputed receipt');raise exception 'Credit note on disputed refund';exception when object_not_in_prerequisite_state then null;end;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select public.acknowledge_credit_note(current_setting('cases.first')::uuid);
do $$begin
 if (public.organisation_finance_statement(current_setting('po.buyer')::uuid,1)->'totals'->>'unpaid_purchases')::numeric<>135 then raise exception 'Buyer payables wrong';end if;
 if not exists(select 1 from public.ingredient_credit_notes where case_id=current_setting('cases.first')::uuid and amount_inr=80 and acknowledged_at is not null) then raise exception 'Credit note acknowledgement missing';end if;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342115',true);
do $$
begin
  if exists (select 1 from public.ingredient_order_cases where order_id=current_setting('stock.order1')::uuid) then
    raise exception 'Order case leaked outside its two organisations'; end if;
  if exists(select 1 from public.ingredient_case_review_events where id=current_setting('dispute.event')::uuid) or exists(select 1 from public.ingredient_commission_settlements where order_id=current_setting('stock.order1')::uuid) then raise exception 'Review or settlement leaked';end if;
  if exists(select 1 from public.ingredient_credit_notes where case_id=current_setting('cases.first')::uuid) then raise exception 'Credit note leaked';end if;
  begin perform public.organisation_finance_statement(current_setting('po.buyer')::uuid,1);raise exception 'Outsider saw finance statement';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'order case and refund assertions passed' as result;
rollback;
