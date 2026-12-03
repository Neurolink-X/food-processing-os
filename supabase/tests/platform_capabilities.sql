begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
 ('a3000000-0000-4000-8000-000000000001','authenticated','authenticated','root-test@example.invalid',now()),
 ('a3000000-0000-4000-8000-000000000002','authenticated','authenticated','delegate-test@example.invalid',now()),
 ('a3000000-0000-4000-8000-000000000003','authenticated','authenticated','outsider-test@example.invalid',now());
insert into food_identity.platform_admins values('a3000000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000001',true);
select public.set_platform_capability('delegate-test@example.invalid','overview',true,'Synthetic grant');
select public.set_platform_capability('delegate-test@example.invalid','overview',true,'Synthetic grant');
select public.set_platform_capability('delegate-test@example.invalid','mode',true,'Synthetic grant');
do $$begin
 if jsonb_array_length(public.platform_permission_records()->'grants')<>2 then raise exception 'Duplicate grant';end if;
 if jsonb_array_length(public.platform_permission_records()->'audit')<>2 then raise exception 'Grant audit mismatch';end if;
end$$;
select set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000002',true);
do $$begin
 if (public.platform_access()->>'root')::boolean or not (public.platform_access()->>'overview')::boolean or not public.can_manage_business_mode() or public.can_manage_platform_finance() or public.can_review_business_profiles() then raise exception 'Permission scope leaked';end if;
 if (public.platform_overview()->>'verified_accounts')::int<3 then raise exception 'Overview missing real rows';end if;
 begin perform public.platform_directory('',1);raise exception 'Directory leaked';exception when insufficient_privilege then null;end;
 begin perform public.set_platform_capability('outsider-test@example.invalid','finance',true,'Unauthorized grant');raise exception 'Delegate escalated';exception when insufficient_privilege then null;end;
 begin perform public.record_platform_fee(gen_random_uuid(),'commission','fixture',current_date,5,'Unauthorized finance');raise exception 'Mode delegate changed finance';exception when insufficient_privilege then null;end;
end$$;
select public.set_business_mode('ingredients',1,'Synthetic delegated mode switch');
select set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000001',true);
select public.set_platform_capability('delegate-test@example.invalid','mode',false,'Synthetic revoke');
select public.set_platform_capability('delegate-test@example.invalid','directory',true,'Synthetic grant');
select set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000002',true);
do $$begin
 if public.can_manage_business_mode() then raise exception 'Revocation ineffective';end if;
 if jsonb_array_length(public.platform_directory('delegate-test',1)->'accounts')<>1 then raise exception 'Directory result invalid';end if;
 begin perform public.set_business_mode('multipurpose',2,'Unauthorized after revoke');raise exception 'Revoked delegate changed mode';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','a3000000-0000-4000-8000-000000000003',true);
do $$begin
 begin perform public.platform_overview();raise exception 'Outsider got overview';exception when insufficient_privilege then null;end;
end$$;
reset role;
rollback;
