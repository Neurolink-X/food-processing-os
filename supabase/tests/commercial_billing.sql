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
select public.record_platform_fee(current_setting('fee.plan')::uuid,'subscription','enterprise_analytics',current_date,99,'Synthetic terms');
select public.record_platform_fee(current_setting('fee.plan')::uuid,'subscription','enterprise_analytics',current_date,99,'Synthetic terms');
select public.record_subscription_period(current_setting('fee.period')::uuid,current_setting('fee.org')::uuid,current_setting('fee.plan')::uuid,current_date,current_date+29,'SYNTH-REF','Synthetic external reference');
select public.record_subscription_period(current_setting('fee.period')::uuid,current_setting('fee.org')::uuid,current_setting('fee.plan')::uuid,current_date,current_date+29,'SYNTH-REF','Synthetic external reference');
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
select set_config('request.jwt.claim.sub','fa060000-0000-4000-8000-000000000002',true);
select set_config('fee.renewal',gen_random_uuid()::text,true);
do $$begin
 if not public.has_enterprise_export(current_setting('fee.org')::uuid) then raise exception 'Active subscription not entitled';end if;
end$$;
select public.request_subscription_renewal(current_setting('fee.renewal')::uuid,current_setting('fee.org')::uuid,public.subscription_renewal_offer(current_setting('fee.org')::uuid),'SYNTH-RENEWAL');
select set_config('request.jwt.claim.sub','fa060000-0000-4000-8000-000000000001',true);
do $$begin
 begin perform public.review_subscription_renewal(current_setting('fee.renewal')::uuid,'approved',98,'Synthetic credit mismatch');raise exception 'Wrong credit accepted';exception when invalid_parameter_value then null;end;
end$$;
select public.review_subscription_renewal(current_setting('fee.renewal')::uuid,'approved',99,'Synthetic matched bank credit');
select public.review_subscription_renewal(current_setting('fee.renewal')::uuid,'approved',99,'Synthetic matched bank credit');
select set_config('request.jwt.claim.sub','fa060000-0000-4000-8000-000000000002',true);
do $$begin
 if not exists(select 1 from public.organisation_subscription_records where id=current_setting('fee.renewal')::uuid and starts_on=current_date+30 and ends_on=current_date+59) then raise exception 'Renewal dates incorrect';end if;
 perform public.enterprise_metrics_export(current_setting('fee.org')::uuid,current_date,current_date);
end$$;
select set_config('request.jwt.claim.sub','fa060000-0000-4000-8000-000000000003',true);
do $$begin
 if exists(select 1 from public.subscription_renewal_requests where id=current_setting('fee.renewal')::uuid) then raise exception 'Renewal leaked';end if;
 begin perform public.enterprise_metrics_export(current_setting('fee.org')::uuid,current_date,current_date);raise exception 'Unauthorized export';exception when insufficient_privilege then null;end;
end$$;

reset role;
select 'billing assertions passed' as result;
rollback;
