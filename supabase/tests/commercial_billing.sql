begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('fa060000-0000-4000-8000-000000000001','authenticated','authenticated','fee-admin-fixture@example.invalid',now()),
('fa060000-0000-4000-8000-000000000002','authenticated','authenticated','fee-owner-fixture@example.invalid',now()),
('fa060000-0000-4000-8000-000000000003','authenticated','authenticated','fee-outsider-fixture@example.invalid',now());
insert into food_identity.platform_admins values('fa060000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','fa060000-0000-4000-8000-000000000002',true);
select set_config('fee.org',public.create_organisation('Billing fixture')::text,true);
do $$begin
 begin perform public.record_platform_fee(gen_random_uuid(),'commission','fixture',current_date+1,1,'Synthetic fee');raise exception 'Non-admin fee change';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','fa060000-0000-4000-8000-000000000001',true);
select set_config('fee.plan',gen_random_uuid()::text,true);
select set_config('fee.period',gen_random_uuid()::text,true);
select public.record_platform_fee(current_setting('fee.plan')::uuid,'subscription','fixture_plan',current_date+1,99,'Synthetic terms');
select public.record_platform_fee(current_setting('fee.plan')::uuid,'subscription','fixture_plan',current_date+1,99,'Synthetic terms');
select public.record_subscription_period(current_setting('fee.period')::uuid,current_setting('fee.org')::uuid,current_setting('fee.plan')::uuid,current_date+1,current_date+30,'SYNTH-REF','Synthetic external reference');
select public.record_subscription_period(current_setting('fee.period')::uuid,current_setting('fee.org')::uuid,current_setting('fee.plan')::uuid,current_date+1,current_date+30,'SYNTH-REF','Synthetic external reference');
do $$begin
 begin perform public.record_subscription_period(gen_random_uuid(),current_setting('fee.org')::uuid,current_setting('fee.plan')::uuid,current_date+2,current_date+31,'SYNTH-OVERLAP','Synthetic overlap');raise exception 'Overlapping period accepted';exception when object_not_in_prerequisite_state then null;end;
end$$;
select set_config('request.jwt.claim.sub','fa060000-0000-4000-8000-000000000002',true);
do $$begin
 if not exists(select 1 from public.organisation_subscription_records where id=current_setting('fee.period')::uuid) or not exists(select 1 from public.platform_fee_versions where id=current_setting('fee.plan')::uuid) then raise exception 'Owner cannot see own terms';end if;
end$$;
select set_config('request.jwt.claim.sub','fa060000-0000-4000-8000-000000000003',true);
do $$begin
 if exists(select 1 from public.organisation_subscription_records where id=current_setting('fee.period')::uuid) or exists(select 1 from public.platform_fee_versions where id=current_setting('fee.plan')::uuid) then raise exception 'Billing records leaked';end if;
end$$;
reset role;
select 'billing assertions passed' as result;
rollback;
