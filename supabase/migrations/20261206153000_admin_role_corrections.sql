-- Super Admin correction of explicitly selected memberships; never grants platform root or business approval.
create table food_identity.admin_role_changes(
 id bigint generated always as identity primary key,
 target_user uuid not null references auth.users(id),
 organisation_id uuid not null references public.organisations(id),
 actor_id uuid not null references auth.users(id),
 change_kind text not null check(change_kind in ('business_type','staff_role','business_setup')),
 old_value text,new_value text not null,reason text not null check(char_length(reason) between 5 and 500),
 changed_at timestamptz not null default now()
);
alter table food_identity.admin_role_changes enable row level security;
revoke all on food_identity.admin_role_changes from public,anon,authenticated;
create index admin_role_changes_target_idx on food_identity.admin_role_changes(target_user,id desc);

create function food_identity.admin_user_workspaces(target_user uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
begin
 if auth.uid() is null or not food_identity.is_platform_admin() then raise exception 'Super Admin required' using errcode='42501';end if;
 return (select jsonb_build_object('email',u.email,'eligible',u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) and not exists(select 1 from food_identity.account_restrictions r where r.user_id=u.id and r.restricted) and not exists(select 1 from food_identity.platform_admins a where a.user_id=u.id),
 'memberships',coalesce((select jsonb_agg(to_jsonb(x)) from (select m.organisation_id,o.name,m.role,p.business_type,p.revision,p.legal_name,p.city,p.region from public.organisation_memberships m join public.organisations o on o.id=m.organisation_id left join public.organisation_business_profiles p on p.organisation_id=o.id where m.user_id=u.id order by m.created_at,m.organisation_id limit 101)x),'[]'::jsonb),
 'history',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,organisation_id,change_kind,old_value,new_value,reason,changed_at from food_identity.admin_role_changes a where a.target_user=u.id order by id desc limit 25)x),'[]'::jsonb))
 from auth.users u where u.id=target_user);
end $fn$;

create function food_identity.admin_correct_workspace(target_user uuid,target_org uuid,command text,expected_revision integer,expected_role text,new_value text,profile_name text,profile_city text,profile_region text,reason_text text)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=auth.uid();org uuid:=target_org;member_role text;old_profile public.organisation_business_profiles%rowtype;prior text;note text:=btrim(reason_text);kind text:=command;
begin
 if actor is null or not food_identity.is_platform_admin() then raise exception 'Super Admin required' using errcode='42501';end if;
 if target_user is null or target_user=actor or note is null or char_length(note) not between 5 and 500 or command is null or command not in ('business_setup','business_type','staff_role') then raise exception 'Invalid correction' using errcode='22023';end if;
 perform 1 from auth.users u where u.id=target_user and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) for update;
 if not found or exists(select 1 from food_identity.platform_admins a where a.user_id=target_user) or exists(select 1 from food_identity.account_restrictions r where r.user_id=target_user and r.restricted) then raise exception 'Active verified non-root user required' using errcode='42501';end if;
 if command='staff_role' then
  if org is null or expected_role is null or expected_role not in ('manager','member') or new_value is null or new_value not in ('manager','member') then raise exception 'Invalid staff change' using errcode='22023';end if;
 else
  if new_value is null or new_value not in ('buyer','supplier','manufacturer','farmer_fpo','service_provider') then raise exception 'Invalid business type' using errcode='22023';end if;
 end if;
 if command='business_setup' then
  if org is not null or exists(select 1 from public.organisation_memberships m where m.user_id=target_user) then raise exception 'Select an existing workspace instead' using errcode='55000';end if;
  if profile_name is null or char_length(btrim(profile_name)) not between 2 and 120 or profile_city is null or char_length(btrim(profile_city)) not between 2 and 80 or profile_region is null or char_length(btrim(profile_region)) not between 2 and 80 then raise exception 'Complete business details required' using errcode='22023';end if;
  insert into public.organisations(name,created_by) values(btrim(profile_name),target_user) returning id into org;
  insert into public.organisation_memberships(organisation_id,user_id,role) values(org,target_user,'owner');
  insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'organisation.admin_created');
 end if;
 perform 1 from public.organisations where id=org for update;
 if not found or exists(select 1 from public.organisation_memberships m where m.organisation_id=org and m.user_id=actor) then raise exception 'Independent administrator required' using errcode='42501';end if;
 select m.role into member_role from public.organisation_memberships m where m.organisation_id=org and m.user_id=target_user for update;
 if not found then raise exception 'Existing membership required' using errcode='42501';end if;
 if command='staff_role' then
  if member_role is distinct from expected_role or member_role='owner' then raise exception 'Refresh membership' using errcode='55000';end if;
  if member_role=new_value then return org;end if;
  prior:=member_role;
  update public.organisation_memberships set role=new_value where organisation_id=org and user_id=target_user;
 else
  if member_role<>'owner' then raise exception 'Select the owner of this business' using errcode='42501';end if;
  select * into old_profile from public.organisation_business_profiles where organisation_id=org;
  if expected_revision is distinct from coalesce(old_profile.revision,0) then raise exception 'Refresh profile' using errcode='55000';end if;
  prior:=old_profile.business_type;
  if prior=new_value then return org;end if;
  if old_profile.revision is null then
   if profile_name is null or char_length(btrim(profile_name)) not between 2 and 120 or profile_city is null or char_length(btrim(profile_city)) not between 2 and 80 or profile_region is null or char_length(btrim(profile_region)) not between 2 and 80 then raise exception 'Complete business details required' using errcode='22023';end if;
   insert into public.organisation_business_profiles(organisation_id,legal_name,business_type,city,region) values(org,btrim(profile_name),new_value,btrim(profile_city),btrim(profile_region));
  else
   update public.organisation_business_reviews set status='changes_requested',decided_by=actor,decided_at=now(),decision_note=note where organisation_id=org and status='pending';
   update public.organisation_business_profiles set business_type=new_value,revision=revision+1,updated_at=now() where organisation_id=org;
  end if;
 end if;
 insert into food_identity.admin_role_changes(target_user,organisation_id,actor_id,change_kind,old_value,new_value,reason) values(target_user,org,actor,kind,prior,new_value,note);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'organisation.admin_'||kind);
 return org;
end $fn$;
create function public.admin_user_workspaces(target_user uuid) returns jsonb language sql stable security invoker set search_path='' as $fn$ select food_identity.admin_user_workspaces(target_user) $fn$;
create function public.admin_correct_workspace(target_user uuid,target_org uuid,command text,expected_revision integer,expected_role text,new_value text,profile_name text,profile_city text,profile_region text,reason_text text) returns uuid language sql security invoker set search_path='' as $fn$ select food_identity.admin_correct_workspace(target_user,target_org,command,expected_revision,expected_role,new_value,profile_name,profile_city,profile_region,reason_text) $fn$;
revoke all on function food_identity.admin_user_workspaces(uuid),public.admin_user_workspaces(uuid),food_identity.admin_correct_workspace(uuid,uuid,text,integer,text,text,text,text,text,text),public.admin_correct_workspace(uuid,uuid,text,integer,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function food_identity.admin_user_workspaces(uuid),public.admin_user_workspaces(uuid),food_identity.admin_correct_workspace(uuid,uuid,text,integer,text,text,text,text,text,text),public.admin_correct_workspace(uuid,uuid,text,integer,text,text,text,text,text,text) to authenticated;
