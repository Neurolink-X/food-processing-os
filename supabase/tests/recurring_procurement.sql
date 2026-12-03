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
select set_config('schedule.key',gen_random_uuid()::text,true);
select set_config('schedule.today',((now() at time zone 'Asia/Kolkata')::date)::text,true);
select public.create_procurement_schedule(current_setting('schedule.key')::uuid,current_setting('stock.order1')::uuid,12,30,7,current_setting('schedule.today')::date);
select public.create_procurement_schedule(current_setting('schedule.key')::uuid,current_setting('stock.order1')::uuid,12,30,7,current_setting('schedule.today')::date);
select public.set_procurement_schedule_enabled(current_setting('schedule.key')::uuid,false);
do $$begin
 begin perform public.run_procurement_schedule(current_setting('schedule.key')::uuid,current_setting('schedule.today')::date);raise exception 'Paused schedule executed';exception when object_not_in_prerequisite_state then null;end;
end$$;
select public.set_procurement_schedule_enabled(current_setting('schedule.key')::uuid,true);
select set_config('schedule.rfq',public.run_procurement_schedule(current_setting('schedule.key')::uuid,current_setting('schedule.today')::date)::text,true);
do $$begin
 if public.run_procurement_schedule(current_setting('schedule.key')::uuid,current_setting('schedule.today')::date)<>current_setting('schedule.rfq')::uuid then raise exception 'Occurrence replay changed';end if;
 if not exists(select 1 from public.ingredient_rfqs where id=current_setting('schedule.rfq')::uuid and status='open' and quantity_kg=12 and needed_by=current_setting('schedule.today')::date+7) then raise exception 'Fresh quote incorrect';end if;
 if exists(select 1 from public.ingredient_purchase_orders where rfq_id=current_setting('schedule.rfq')::uuid) then raise exception 'Automatic order issued';end if;
 if not exists(select 1 from public.ingredient_procurement_schedules where id=current_setting('schedule.key')::uuid and next_on=current_setting('schedule.today')::date+30) then raise exception 'Next cycle incorrect';end if;
 begin perform public.run_procurement_schedule(current_setting('schedule.key')::uuid,current_setting('schedule.today')::date+30);raise exception 'Future occurrence executed';exception when object_not_in_prerequisite_state then null;end;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$begin
 if exists(select 1 from public.ingredient_procurement_schedules where id=current_setting('schedule.key')::uuid) or exists(select 1 from public.ingredient_procurement_occurrences where schedule_id=current_setting('schedule.key')::uuid) then raise exception 'Supplier saw private buyer plan';end if;
 begin perform public.run_procurement_schedule(current_setting('schedule.key')::uuid,current_setting('schedule.today')::date);raise exception 'Supplier ran schedule';exception when insufficient_privilege then null;end;
end$$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('schedule.auto',gen_random_uuid()::text,true);
select public.create_procurement_schedule(current_setting('schedule.auto')::uuid,current_setting('stock.order1')::uuid,11,14,3,current_setting('schedule.today')::date);
select public.set_procurement_schedule_automatic(current_setting('schedule.auto')::uuid,true);
do $$begin
 begin perform food_identity.run_due_procurement_schedules(20);raise exception 'Public user invoked privileged worker';exception when insufficient_privilege then null;end;
end$$;
reset role;
select set_config('request.jwt.claim.sub','',true);
do $$begin
 if (food_identity.run_due_procurement_schedules(20)->>'generated')::int<>1 then raise exception 'Automatic schedule failed without JWT';end if;
 if (food_identity.run_due_procurement_schedules(20)->>'generated')::int<>0 then raise exception 'Automatic worker duplicated occurrence';end if;
 if not exists(select 1 from public.ingredient_procurement_occurrences o join public.ingredient_rfqs r on r.id=o.rfq_id where o.schedule_id=current_setting('schedule.auto')::uuid and r.status='open' and r.quantity_kg=11 and r.needed_by=current_setting('schedule.today')::date+3) then raise exception 'Automatic RFQ missing';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('schedule.revoked',gen_random_uuid()::text,true);
select public.create_procurement_schedule(current_setting('schedule.revoked')::uuid,current_setting('stock.order1')::uuid,11,14,3,current_setting('schedule.today')::date);
select public.set_procurement_schedule_automatic(current_setting('schedule.revoked')::uuid,true);
reset role;
update auth.users set banned_until=now()+interval '1 day' where id='c16f003e-70ea-4cad-ab67-27413a342111';
select set_config('request.jwt.claim.sub','',true);
do $$begin
 if (food_identity.run_due_procurement_schedules(20)->>'blocked')::int<>1 then raise exception 'Revoked actor did not block worker';end if;
 if exists(select 1 from public.ingredient_procurement_occurrences where schedule_id=current_setting('schedule.revoked')::uuid) then raise exception 'Revoked actor generated order';end if;
 if not exists(select 1 from public.ingredient_procurement_schedules where id=current_setting('schedule.revoked')::uuid and last_automatic_error='42501') then raise exception 'Block reason not recorded';end if;
end$$;
rollback;
