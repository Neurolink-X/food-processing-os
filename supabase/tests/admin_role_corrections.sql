begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('a4700000-0000-4000-8000-000000000001','authenticated','authenticated','root-role@example.invalid',now()),
('a4700000-0000-4000-8000-000000000002','authenticated','authenticated','target-role@example.invalid',now()),
('a4700000-0000-4000-8000-000000000003','authenticated','authenticated','outsider-role@example.invalid',now());
insert into food_identity.platform_admins values('a4700000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','a4700000-0000-4000-8000-000000000003',true);
do $fn$begin
 begin perform public.admin_user_workspaces('a4700000-0000-4000-8000-000000000002');raise exception 'Unauthorized role read';exception when insufficient_privilege then null;end;
 begin perform public.admin_correct_workspace('a4700000-0000-4000-8000-000000000002',null,'business_setup',0,null,'supplier','Test','City','Region','Unauthorized role setup');raise exception 'Unauthorized role write';exception when insufficient_privilege then null;end;
end $fn$;
select set_config('request.jwt.claim.sub','a4700000-0000-4000-8000-000000000001',true);
select set_config('role.org',public.admin_correct_workspace('a4700000-0000-4000-8000-000000000002',null,'business_setup',0,null,'supplier','Test business','Kanpur','UP','Authorized setup')::text,true);
select set_config('request.jwt.claim.sub','a4700000-0000-4000-8000-000000000002',true);
select public.submit_business_review(current_setting('role.org')::uuid,1);
select set_config('request.jwt.claim.sub','a4700000-0000-4000-8000-000000000001',true);
select public.admin_correct_workspace('a4700000-0000-4000-8000-000000000002',current_setting('role.org')::uuid,'business_type',1,'owner','manufacturer','','','','Correct wrong business type');
do $fn$begin
 if public.admin_user_workspaces('a4700000-0000-4000-8000-000000000002')->'memberships'->0->>'business_type' is distinct from 'manufacturer' then raise exception 'Correction absent';end if;
 begin perform public.admin_correct_workspace('a4700000-0000-4000-8000-000000000002',current_setting('role.org')::uuid,'business_type',1,'owner','buyer','','','','Stale correction');raise exception 'Stale update accepted';exception when sqlstate '55000' then null;end;
 begin perform public.admin_correct_workspace('a4700000-0000-4000-8000-000000000002',current_setting('role.org')::uuid,'staff_role',2,'owner','member','','','','Owner demotion');raise exception 'Owner demotion accepted';exception when invalid_parameter_value then null;end;
end $fn$;
select set_config('request.jwt.claim.sub','a4700000-0000-4000-8000-000000000002',true);
do $fn$begin
 if not exists(select 1 from public.organisation_business_profiles where organisation_id=current_setting('role.org')::uuid and business_type='manufacturer' and revision=2) then raise exception 'Owner cannot see corrected role';end if;
 if not exists(select 1 from public.organisation_business_reviews where organisation_id=current_setting('role.org')::uuid and revision=1 and status='changes_requested') then raise exception 'Prior pending review not closed';end if;
 if exists(select 1 from public.organisation_business_reviews where organisation_id=current_setting('role.org')::uuid and revision=2 and status='approved') then raise exception 'Approval bypass';end if;
end $fn$;
reset role;
rollback;
