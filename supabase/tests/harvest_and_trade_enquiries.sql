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

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
do $$
begin
  begin
    perform public.publish_harvest(gen_random_uuid(),current_setting('po.supplier3')::uuid,
      'Synthetic crop','Grade A','Kanpur',current_date+2,current_date+15,500,42.50);
    raise exception 'Non-farm supplier published harvest';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select set_config('harvest.offer',gen_random_uuid()::text,true);
select public.publish_harvest(current_setting('harvest.offer')::uuid,current_setting('po.supplier2')::uuid,
  'Synthetic guava','Grade A','Kanpur',current_date+2,current_date+15,500,42.50);
select public.publish_harvest(current_setting('harvest.offer')::uuid,current_setting('po.supplier2')::uuid,
  'Synthetic guava','Grade A','Kanpur',current_date+2,current_date+15,500,42.50);
reset role;
set local role anon;
do $$
begin
  if (select count(*) from public.discover_harvest('GUAVA') where id=current_setting('harvest.offer')::uuid
    and estimated_kg=500 and indicative_inr_per_kg=42.50) <> 1 then raise exception 'Public harvest offer missing'; end if;
  begin
    perform 1 from public.harvest_enquiries limit 1;
    raise exception 'Anonymous user can read private enquiries';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('harvest.export',gen_random_uuid()::text,true);
select public.request_harvest_enquiry(current_setting('harvest.export')::uuid,current_setting('harvest.offer')::uuid,
  current_setting('po.buyer')::uuid,100,'ae','Jebel Ali',current_date+12,'Confirm packaging and loading availability.');
select public.request_harvest_enquiry(current_setting('harvest.export')::uuid,current_setting('harvest.offer')::uuid,
  current_setting('po.buyer')::uuid,100,'AE','Jebel Ali',current_date+12,'Confirm packaging and loading availability.');
select set_config('harvest.domestic',public.request_harvest_enquiry(gen_random_uuid(),current_setting('harvest.offer')::uuid,
  current_setting('po.buyer')::uuid,200,'IN','Noida',current_date+12,'Confirm collection and grade.')::text,true);
do $$
begin
  if (select count(*) from public.harvest_enquiries where offer_id=current_setting('harvest.offer')::uuid) <> 2 then
    raise exception 'Enquiry retry duplicated private records'; end if;
  begin
    perform public.request_harvest_enquiry(gen_random_uuid(),current_setting('harvest.offer')::uuid,
      current_setting('po.buyer')::uuid,501,'IN','Noida',current_date+12,'Excess requested weight.');
    raise exception 'Above-availability enquiry succeeded';
  exception when object_not_in_prerequisite_state then null;
  end;
  begin
    perform public.request_harvest_enquiry(gen_random_uuid(),current_setting('harvest.offer')::uuid,
      current_setting('po.buyer')::uuid,100,'ZZ','Unknown',current_date+12,'Invalid destination code.');
    raise exception 'Invalid country accepted';
  exception when check_violation then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.update_harvest_enquiry(current_setting('harvest.export')::uuid,'reply','Discussed anticipated collection timing.');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
do $$
begin
  if exists (select 1 from public.harvest_enquiries where id=current_setting('harvest.export')::uuid) then
    raise exception 'Another supplier saw a private enquiry'; end if;
  begin
    perform public.update_harvest_enquiry(current_setting('harvest.export')::uuid,'reply','Unrelated supplier reply.');
    raise exception 'Another supplier could reply';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.quote_export(current_setting('harvest.export')::uuid,0,'USD',2.1234,15,5,3,'FCA','Kanpur warehouse','080450','Advance after independent verification',current_date+8);
select public.quote_export(current_setting('harvest.export')::uuid,0,'USD',2.1234,15,5,3,'FCA','Kanpur warehouse','080450','Advance after independent verification',current_date+8);
select public.quote_export(current_setting('harvest.export')::uuid,1,'USD',2.1,15,5,3,'FCA','Kanpur warehouse','080450','Revised payment terms',current_date+8);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
do $$ begin
 if exists(select 1 from public.export_quote_versions where enquiry_id=current_setting('harvest.export')::uuid) then raise exception 'Foreign export data visible'; end if;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$ begin
 if (select count(*) from public.export_quote_versions where enquiry_id=current_setting('harvest.export')::uuid)<>2 or not exists(select 1 from public.export_quote_versions where enquiry_id=current_setting('harvest.export')::uuid and revision=1 and total=235.34) then raise exception 'Quote totals or replay invalid'; end if;
 begin perform public.select_export_quote(current_setting('harvest.export')::uuid,1);raise exception 'Stale quote selected';exception when object_not_in_prerequisite_state then null;end;
end $$;
select public.select_export_quote(current_setting('harvest.export')::uuid,2);
select public.select_export_quote(current_setting('harvest.export')::uuid,2);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select set_config('harvest.doc',gen_random_uuid()::text,true);
select public.record_export_reference(current_setting('harvest.doc')::uuid,current_setting('harvest.export')::uuid,'packing_list','TEST-REF','Synthetic issuer',current_date);
select public.record_export_reference(current_setting('harvest.doc')::uuid,current_setting('harvest.export')::uuid,'packing_list','TEST-REF','Synthetic issuer',current_date);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$ begin
 if (select count(*) from public.export_document_references where enquiry_id=current_setting('harvest.export')::uuid)<>1 then raise exception 'Document replay invalid';end if;
end $$;

reset role;
insert into food_identity.export_reviewers(user_id) values('c16f003e-70ea-4cad-ab67-27413a342114');
set local role authenticated;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select public.review_export_document(current_setting('harvest.doc')::uuid,0,'accepted','Synthetic reference checked independently');
select public.review_export_document(current_setting('harvest.doc')::uuid,0,'accepted','Synthetic reference checked independently');
select public.review_export_document(current_setting('harvest.doc')::uuid,1,'withdrawn','Synthetic review withdrawal note');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('harvest.payment',gen_random_uuid()::text,true);
select public.report_export_payment(current_setting('harvest.payment')::uuid,current_setting('harvest.export')::uuid,100,'SYNTH-TEST-REF',current_date);
select public.report_export_payment(current_setting('harvest.payment')::uuid,current_setting('harvest.export')::uuid,100,'SYNTH-TEST-REF',current_date);
do $$ begin
 begin perform public.report_export_payment(gen_random_uuid(),current_setting('harvest.export')::uuid,200,'SYNTH-OVERPAY',current_date);raise exception 'Overpayment accepted';exception when invalid_parameter_value then null;end;
 if (select count(*) from public.export_document_reviews where document_id=current_setting('harvest.doc')::uuid)<>2 then raise exception 'Review history missing';end if;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.reconcile_export_payment(current_setting('harvest.payment')::uuid,'matched','Synthetic external bank record matched');
select public.reconcile_export_payment(current_setting('harvest.payment')::uuid,'matched','Synthetic external bank record matched');
do $$ begin
 begin
   perform public.reconcile_export_payment(current_setting('harvest.payment')::uuid,'rejected','Synthetic conflicting decision');
   raise exception 'Matched payment was reversed';
 exception when object_not_in_prerequisite_state then null; end;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('harvest.rejected_payment',gen_random_uuid()::text,true);
select public.report_export_payment(current_setting('harvest.rejected_payment')::uuid,current_setting('harvest.export')::uuid,133,'SYNTH-REJECTED-REF',current_date);
do $$ begin
 begin
   perform public.report_export_payment(gen_random_uuid(),current_setting('harvest.export')::uuid,0.01,'SYNTH-FULL-BALANCE',current_date);
   raise exception 'Reported payments did not reserve the remaining balance';
 exception when invalid_parameter_value then null;end;
 begin
   perform public.reconcile_export_payment(current_setting('harvest.rejected_payment')::uuid,'matched','Synthetic unauthorized buyer decision');
   raise exception 'Buyer could reconcile own payment';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.reconcile_export_payment(current_setting('harvest.rejected_payment')::uuid,'rejected','Synthetic bank record not found');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select public.report_export_payment(gen_random_uuid(),current_setting('harvest.export')::uuid,133,'SYNTH-REPLACEMENT-REF',current_date);
do $$ begin
 if (select sum(amount) from public.export_payment_records where enquiry_id=current_setting('harvest.export')::uuid and status in('matched','reported'))<>233 then
   raise exception 'Rejected payment did not free the exact remaining balance';
 end if;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
do $$ begin
 if exists(select 1 from public.export_payment_records where id=current_setting('harvest.payment')::uuid) or exists(select 1 from public.export_document_reviews where document_id=current_setting('harvest.doc')::uuid) then raise exception 'Unrelated tenant saw private export records';end if;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select public.update_harvest_enquiry(current_setting('harvest.export')::uuid,'close',null);
do $$
begin
  if not exists (select 1 from public.harvest_enquiries where id=current_setting('harvest.export')::uuid
    and destination_country='AE' and response is not null and closed_at is not null) then
    raise exception 'Export enquiry lifecycle failed'; end if;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.save_export_freight(current_setting('harvest.export')::uuid,0,'sea','Synthetic carrier','FIXTURE-BOOK','Kanpur','Dubai',current_date,current_date+5,'Synthetic external booking');
select public.save_export_freight(current_setting('harvest.export')::uuid,0,'sea','Synthetic carrier','FIXTURE-BOOK','Kanpur','Dubai',current_date,current_date+5,'Synthetic external booking');
select set_config('freight.event',gen_random_uuid()::text,true);
do $$begin
 begin perform public.record_export_freight_event(gen_random_uuid(),current_setting('harvest.export')::uuid,1,'arrived',now(),'Dubai','FIXTURE-ARR','Synthetic arrival');raise exception 'Arrival before departure accepted';exception when object_not_in_prerequisite_state then null;end;
end$$;
select public.record_export_freight_event(current_setting('freight.event')::uuid,current_setting('harvest.export')::uuid,1,'departed',now(),'Kanpur','FIXTURE-DEP','Synthetic departure');
select public.record_export_freight_event(current_setting('freight.event')::uuid,current_setting('harvest.export')::uuid,1,'departed',now(),'Kanpur','FIXTURE-DEP','Synthetic departure');
do $$begin
 begin perform public.save_export_freight(current_setting('harvest.export')::uuid,1,'air','Synthetic carrier','FIXTURE-BOOK2','Kanpur','Dubai',current_date,current_date+1,'Synthetic replacement');raise exception 'Departed plan replaced';exception when object_not_in_prerequisite_state then null;end;
 if (select count(*) from public.export_freight_events where enquiry_id=current_setting('harvest.export')::uuid)<>1 then raise exception 'Event retry duplicated';end if;
end$$;
select public.record_export_freight_event(gen_random_uuid(),current_setting('harvest.export')::uuid,1,'arrived',now(),'Dubai','FIXTURE-ARR','Synthetic arrival');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
do $$begin
 if exists(select 1 from public.export_freight_plans where enquiry_id=current_setting('harvest.export')::uuid) or exists(select 1 from public.export_freight_events where enquiry_id=current_setting('harvest.export')::uuid) then raise exception 'Freight data leaked';end if;
end$$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select public.decide_supplier_evidence(current_setting('harvest.evidence2')::uuid,'revoked','Synthetic verification withdrawn.');
reset role;
set local role anon;
do $$
begin
  if exists (select 1 from public.discover_harvest('',current_setting('harvest.offer')::uuid)) then
    raise exception 'Offer still public after verification was withdrawn'; end if;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$begin
 if not exists(select 1 from jsonb_array_elements(public.organisation_commerce_metrics(current_setting('po.buyer')::uuid,current_date-1,current_date)->'export_payments') p where p->>'currency'='USD' and p->>'direction'='outbound' and (p->>'matched_amount')::numeric=100) then raise exception 'Export analytics did not match confirmed payment';end if;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
do $$begin
 begin perform public.organisation_commerce_metrics(current_setting('po.buyer')::uuid,current_date-1,current_date);raise exception 'Outsider metrics access';exception when insufficient_privilege then null;end;
end$$;

reset role;
select 'harvest and trade enquiry assertions passed' as result;
rollback;
