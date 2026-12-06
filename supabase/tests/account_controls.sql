begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('a4600000-0000-4000-8000-000000000001','authenticated','authenticated','admin-control@example.invalid',now()),
('a4600000-0000-4000-8000-000000000002','authenticated','authenticated','owner-control@example.invalid',now()),
('a4600000-0000-4000-8000-000000000003','authenticated','authenticated','outsider-control@example.invalid',now());
update auth.users set raw_app_meta_data='{"provider":"google"}',raw_user_meta_data='{"name":"Fixture customer","role":"super_admin"}',created_at=now()+interval '1 minute',last_sign_in_at=now() where id='a4600000-0000-4000-8000-000000000003';
insert into food_identity.platform_admins values('a4600000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','a4600000-0000-4000-8000-000000000002',true);
select set_config('control.org',public.create_organisation('Fixture organisation')::text,true);
do $$begin
 begin perform public.platform_directory('',1);raise exception 'Customer directory access allowed';exception when insufficient_privilege then null;end;
 begin perform public.set_account_restriction('a4600000-0000-4000-8000-000000000003',true,'Unauthorized restriction');raise exception 'Non root restriction accepted';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','a4600000-0000-4000-8000-000000000001',true);
do $registration$declare account jsonb;begin
 account:=public.platform_directory('outsider-control@example.invalid',1)->'accounts'->0;
 if account->>'account_kind' is distinct from 'customer' or account->>'provider' is distinct from 'google' or account->>'display_name' is distinct from 'Fixture customer' or account->>'registered_at' is null or account->>'last_sign_in_at' is null then raise exception 'Registration metadata missing or forged role accepted';end if;
end$registration$;
select public.rename_organisation_display(current_setting('control.org')::uuid,'Fixture organisation','Updated fixture','Synthetic correction');
select public.set_account_restriction('a4600000-0000-4000-8000-000000000002',true,'Synthetic restriction');
select public.set_account_restriction('a4600000-0000-4000-8000-000000000002',true,'Synthetic restriction');
do $$begin
 if jsonb_array_length(public.account_control_records()->'restrictions')<>1 then raise exception 'Restriction audit duplicate';end if;
 begin perform public.set_account_restriction('a4600000-0000-4000-8000-000000000001',true,'Self restriction');raise exception 'Root restriction allowed';exception when invalid_parameter_value then null;end;
end$$;
select set_config('request.jwt.claim.sub','a4600000-0000-4000-8000-000000000002',true);
do $$begin
 if exists(select 1 from public.organisations where id=current_setting('control.org')::uuid) then raise exception 'Restricted account read protected data';end if;
 begin perform public.create_organisation('Blocked org');raise exception 'Restricted account created organisation';exception when insufficient_privilege then null;end;
 begin perform public.configure_procurement(current_setting('control.org')::uuid,false,null);raise exception 'Restricted account changed procurement';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','a4600000-0000-4000-8000-000000000001',true);
select public.set_account_restriction('a4600000-0000-4000-8000-000000000002',false,'Synthetic restoration');
select set_config('request.jwt.claim.sub','a4600000-0000-4000-8000-000000000002',true);
do $$begin
 if not exists(select 1 from public.organisations where id=current_setting('control.org')::uuid and name='Updated fixture') then raise exception 'Restore or rename failed';end if;
end$$;
reset role;
rollback;
