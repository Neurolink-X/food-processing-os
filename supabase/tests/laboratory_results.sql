begin;
-- Local/hosted isolated rollback fixture, never persistent accounts or production orders.
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('d9060000-0000-4000-8000-000000000001','authenticated','authenticated','maker-fixture-buyer@example.invalid',now()),
('d9060000-0000-4000-8000-000000000002','authenticated','authenticated','maker-fixture-supplier@example.invalid',now()),
('d9060000-0000-4000-8000-000000000003','authenticated','authenticated','maker-fixture-reviewer@example.invalid',now()),
('d9060000-0000-4000-8000-000000000004','authenticated','authenticated','maker-fixture-outsider@example.invalid',now());
insert into food_identity.business_reviewers values('d9060000-0000-4000-8000-000000000003');
insert into food_identity.platform_admins values('d9060000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select set_config('test.buyer',public.create_organisation('Manufacturing fixture buyer')::text,true);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select set_config('test.maker',public.create_organisation('Manufacturing fixture maker')::text,true);
select public.save_business_profile(current_setting('test.maker')::uuid,0,'Manufacturing fixture maker','manufacturer','Kanpur','Uttar Pradesh');
select set_config('test.review',public.submit_business_review(current_setting('test.maker')::uuid,1)::text,true);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000003',true);
select public.decide_business_review(current_setting('test.review')::uuid,'approved','Synthetic profile review');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select set_config('test.evidence',public.submit_supplier_evidence(current_setting('test.maker')::uuid,'Synthetic issuer','MAKER-FIXTURE',current_date+20)::text,true);
select set_config('test.raw',public.create_ingredient_listing(current_setting('test.maker')::uuid,'Fixture raw','Synthetic raw material',1,10)::text,true);
select set_config('test.output',public.create_ingredient_listing(current_setting('test.maker')::uuid,'Fixture finished','Synthetic output product',1,20)::text,true);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000003',true);
select public.decide_supplier_evidence(current_setting('test.evidence')::uuid,'approved','Synthetic evidence review');

select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select set_config('lab.offer',gen_random_uuid()::text,true);
select public.submit_industry_offer(current_setting('lab.offer')::uuid,current_setting('test.maker')::uuid,'laboratory','Synthetic lab','Synthetic analytical scope','Synthetic issuer','TEST-LAB',current_date+20);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000003',true);
select public.review_industry_offer(current_setting('lab.offer')::uuid,'approved','Synthetic scope review');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select set_config('lab.request',gen_random_uuid()::text,true);
select public.request_industry_service(current_setting('lab.request')::uuid,current_setting('test.buyer')::uuid,current_setting('lab.offer')::uuid,'Synthetic food sample','Measure declared analyte',1,current_date+5);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select public.advance_industry_service(current_setting('lab.request')::uuid,'quote',100,current_date+3,null,'Synthetic quotation');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select public.advance_industry_service(current_setting('lab.request')::uuid,'accept',null,null,null,null);
select set_config('lab.sample',gen_random_uuid()::text,true);
select public.register_laboratory_sample(current_setting('lab.request')::uuid,current_setting('lab.sample')::uuid,'SAMPLE-01','BATCH-01',now()-interval '2 hours','Synthetic collection evidence');
select public.register_laboratory_sample(current_setting('lab.request')::uuid,current_setting('lab.sample')::uuid,'SAMPLE-01','BATCH-01',now()-interval '2 hours','Synthetic collection evidence');
do $$begin
 begin perform public.register_laboratory_sample(current_setting('lab.request')::uuid,gen_random_uuid(),'SAMPLE-02','BATCH-02',now(),'Excess sample');raise exception 'Count exceeded';exception when object_not_in_prerequisite_state then null;end;
end$$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select public.advance_industry_service(current_setting('lab.request')::uuid,'receive',null,null,'INTAKE-01',null);
select public.receive_laboratory_sample(current_setting('lab.sample')::uuid,now()-interval '1 hour','Synthetic receipt');
do $$begin
 begin perform public.advance_industry_service(current_setting('lab.request')::uuid,'complete',null,null,'REPORT-01','No results yet');raise exception 'Missing result allowed';exception when object_not_in_prerequisite_state then null;end;
end$$;
select set_config('lab.result',gen_random_uuid()::text,true);
select public.record_laboratory_result(current_setting('lab.sample')::uuid,current_setting('lab.result')::uuid,'Moisture','Synthetic method',12,'%',0,10,now(),'REPORT-01');
select public.record_laboratory_result(current_setting('lab.sample')::uuid,current_setting('lab.result')::uuid,'Moisture','Synthetic method',12,'%',0,10,now(),'REPORT-01');
do $$begin
 if not exists(select 1 from public.laboratory_results where id=current_setting('lab.result')::uuid and outcome='outside_limit') then raise exception 'Limit evaluation wrong';end if;
end$$;
select public.advance_laboratory_capa(current_setting('lab.result')::uuid,'open','Synthetic root cause','Synthetic corrective plan',current_date+4,null);
select public.advance_laboratory_capa(current_setting('lab.result')::uuid,'complete',null,null,null,'Synthetic corrective evidence');
select public.advance_industry_service(current_setting('lab.request')::uuid,'complete',null,null,'REPORT-01','Synthetic reported result');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select public.advance_laboratory_capa(current_setting('lab.result')::uuid,'verify',null,null,null,'Synthetic independent verification');
do $$begin
 if not exists(select 1 from public.laboratory_corrective_actions where result_id=current_setting('lab.result')::uuid and verified_at is not null) then raise exception 'CAPA not verified';end if;
 begin perform public.record_laboratory_result(current_setting('lab.sample')::uuid,gen_random_uuid(),'Moisture','Synthetic method',1,'%',0,10,now(),'BAD');raise exception 'Buyer wrote lab result';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000004',true);
do $$begin
 if exists(select 1 from public.laboratory_samples where id=current_setting('lab.sample')::uuid) or exists(select 1 from public.laboratory_results where id=current_setting('lab.result')::uuid) or exists(select 1 from public.laboratory_corrective_actions where result_id=current_setting('lab.result')::uuid) then raise exception 'Laboratory data leaked';end if;
end$$;
reset role;
rollback;
