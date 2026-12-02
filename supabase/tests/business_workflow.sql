begin;
insert into auth.users (id,aud,role,email,email_confirmed_at) values
('a04f003e-70ea-4cad-ab67-27413a342111','authenticated','authenticated','business-owner@example.invalid',now()),
('a04f003e-70ea-4cad-ab67-27413a342112','authenticated','authenticated','business-member@example.invalid',now()),
('a04f003e-70ea-4cad-ab67-27413a342113','authenticated','authenticated','business-reviewer@example.invalid',now()),
('a04f003e-70ea-4cad-ab67-27413a342114','authenticated','authenticated','business-outsider@example.invalid',now());
insert into food_identity.business_reviewers values
('a04f003e-70ea-4cad-ab67-27413a342111'),('a04f003e-70ea-4cad-ab67-27413a342113');

set local role authenticated;
select set_config('request.jwt.claim.sub','a04f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('test.org',public.create_organisation('Business test tenant')::text,true);
select set_config('test.invite',public.invite_member(current_setting('test.org')::uuid,'business-member@example.invalid')::text,true);
select public.save_business_profile(current_setting('test.org')::uuid,0,'Food Ingredients Ltd','supplier','Kanpur','Uttar Pradesh');

select set_config('request.jwt.claim.sub','a04f003e-70ea-4cad-ab67-27413a342112',true);
select public.accept_member_invitation(current_setting('test.invite')::uuid);
do $$
begin
  if not exists (select 1 from public.organisation_business_profiles where organisation_id = current_setting('test.org')::uuid)
    then raise exception 'Member cannot read own profile'; end if;
  begin
    perform public.save_business_profile(current_setting('test.org')::uuid,1,'Denied Edit','supplier','Kanpur','Uttar Pradesh');
    raise exception 'Member edited profile';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.organisation_roster(current_setting('test.org')::uuid);
    raise exception 'Member read owner-only roster';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','a04f003e-70ea-4cad-ab67-27413a342111',true);
select public.set_organisation_role(current_setting('test.org')::uuid,'a04f003e-70ea-4cad-ab67-27413a342112','manager');
do $$
begin
  if (select count(*) from public.organisation_roster(current_setting('test.org')::uuid) where member_role = 'manager') <> 1
    then raise exception 'Team role update failed'; end if;
  begin
    perform public.set_organisation_role(current_setting('test.org')::uuid,'a04f003e-70ea-4cad-ab67-27413a342111','member');
    raise exception 'Owner demoted';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','a04f003e-70ea-4cad-ab67-27413a342112',true);
select public.save_business_profile(current_setting('test.org')::uuid,1,'Food Ingredients Pvt Ltd','supplier','Kanpur','Uttar Pradesh');
do $$
begin
  begin
    perform public.save_business_profile(current_setting('test.org')::uuid,1,'Stale name','supplier','Kanpur','Uttar Pradesh');
    raise exception 'Stale edit overwritten';
  exception when serialization_failure then null;
  end;
  begin
    perform public.submit_business_review(current_setting('test.org')::uuid,2);
    raise exception 'Manager submitted a review';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','a04f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('test.review',public.submit_business_review(current_setting('test.org')::uuid,2)::text,true);
do $$
begin
  if public.submit_business_review(current_setting('test.org')::uuid,2) is distinct from current_setting('test.review')::uuid
    then raise exception 'Repeated submit duplicated review'; end if;
  begin
    perform public.save_business_profile(current_setting('test.org')::uuid,2,'During review','supplier','Kanpur','Uttar Pradesh');
    raise exception 'Pending profile edited';
  exception when object_not_in_prerequisite_state then null;
  end;
  begin
    perform public.decide_business_review(current_setting('test.review')::uuid,'approved','Conflicted reviewer');
    raise exception 'Self review accepted';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','a04f003e-70ea-4cad-ab67-27413a342114',true);
do $$
begin
  if exists (select 1 from public.organisation_business_profiles where organisation_id = current_setting('test.org')::uuid)
    or exists (select 1 from public.organisation_business_reviews where id = current_setting('test.review')::uuid)
    or public.can_review_business_profiles() then raise exception 'Cross-tenant access'; end if;
  begin
    perform public.decide_business_review(current_setting('test.review')::uuid,'approved','Unauthorized');
    raise exception 'Unauthorized review accepted';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','a04f003e-70ea-4cad-ab67-27413a342113',true);
select public.decide_business_review(current_setting('test.review')::uuid,'changes_requested','Correct the city in the business profile.');
select set_config('request.jwt.claim.sub','a04f003e-70ea-4cad-ab67-27413a342111',true);
select public.save_business_profile(current_setting('test.org')::uuid,2,'Food Ingredients Pvt Ltd','supplier','Unnao','Uttar Pradesh');
select set_config('test.final_review',public.submit_business_review(current_setting('test.org')::uuid,3)::text,true);
select set_config('request.jwt.claim.sub','a04f003e-70ea-4cad-ab67-27413a342113',true);
select public.decide_business_review(current_setting('test.final_review')::uuid,'approved','Profile information reviewed internally.');
select set_config('request.jwt.claim.sub','a04f003e-70ea-4cad-ab67-27413a342111',true);
do $$
begin
  if (select count(*) from public.organisation_business_reviews where organisation_id = current_setting('test.org')::uuid) <> 2
    or not exists (select 1 from public.organisation_business_reviews
      where id = current_setting('test.final_review')::uuid and status = 'approved' and profile_snapshot->>'city' = 'Unnao')
    or not exists (select 1 from public.organisation_audit_events
      where organisation_id = current_setting('test.org')::uuid and event_type = 'organisation.business_review_approved')
    then raise exception 'Review history or audit missing'; end if;
end $$;
reset role;
select 'business workflow assertions passed' as result;
rollback;
