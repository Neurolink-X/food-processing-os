begin;

insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('a02d8204-1fa5-4911-85ec-50ed89ff2b11', 'authenticated', 'authenticated', 'team-owner@example.invalid', now()),
  ('a02d8204-1fa5-4911-85ec-50ed89ff2b12', 'authenticated', 'authenticated', 'team-member@example.invalid', now()),
  ('a02d8204-1fa5-4911-85ec-50ed89ff2b13', 'authenticated', 'authenticated', 'team-outsider@example.invalid', now()),
  ('a02d8204-1fa5-4911-85ec-50ed89ff2b14', 'authenticated', 'authenticated', 'team-unverified@example.invalid', null);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a02d8204-1fa5-4911-85ec-50ed89ff2b11', true);
select set_config('test.organisation', public.create_organisation('Test team')::text, true);
select set_config('test.invitation', public.invite_member(current_setting('test.organisation')::uuid, 'TEAM-MEMBER@example.invalid')::text, true);
select set_config('test.revoked', public.invite_member(current_setting('test.organisation')::uuid, 'team-outsider@example.invalid')::text, true);
select public.revoke_member_invitation(current_setting('test.revoked')::uuid);
select set_config('test.expired', public.invite_member(current_setting('test.organisation')::uuid, 'team-outsider@example.invalid')::text, true);
select set_config('test.unverified', public.invite_member(current_setting('test.organisation')::uuid, 'team-unverified@example.invalid')::text, true);

do $$
begin
  if public.invite_member(current_setting('test.organisation')::uuid, 'team-member@example.invalid')
      is distinct from current_setting('test.invitation')::uuid then
    raise exception 'Repeated invitation created a duplicate';
  end if;
end $$;

reset role;
update public.organisation_invitations set expires_at = now() - interval '1 second'
where id = current_setting('test.expired')::uuid;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a02d8204-1fa5-4911-85ec-50ed89ff2b13', true);
do $$
declare
  id_setting text;
begin
  if exists (select 1 from public.organisation_invitations where organisation_id = current_setting('test.organisation')::uuid) then
    raise exception 'Unauthorized invitation visibility';
  end if;
  foreach id_setting in array array['test.invitation', 'test.revoked', 'test.expired'] loop
    begin
      perform public.accept_member_invitation(current_setting(id_setting)::uuid);
      raise exception 'Invalid invitation acceptance';
    exception when insufficient_privilege then null;
    end;
  end loop;
  begin
    perform public.invite_member(current_setting('test.organisation')::uuid, 'team-member@example.invalid');
    raise exception 'Outsider created an invitation';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'a02d8204-1fa5-4911-85ec-50ed89ff2b14', true);
do $$
begin
  begin
    perform public.accept_member_invitation(current_setting('test.unverified')::uuid);
    raise exception 'Unverified account accepted an invitation';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'a02d8204-1fa5-4911-85ec-50ed89ff2b12', true);
do $$
begin
  if (select count(*) from public.organisation_invitations where organisation_id = current_setting('test.organisation')::uuid) <> 1 then
    raise exception 'Invitee inbox scope failed';
  end if;
  begin
    perform public.revoke_member_invitation(current_setting('test.invitation')::uuid);
    raise exception 'Invitee revoked an invitation';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.organisation_invitations set revoked_at = now() where id = current_setting('test.invitation')::uuid;
    raise exception 'Direct invitation write succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.accept_member_invitation(current_setting('test.invitation')::uuid);
select public.accept_member_invitation(current_setting('test.invitation')::uuid);
do $$
begin
  if (select count(*) from public.organisation_memberships where organisation_id = current_setting('test.organisation')::uuid and role = 'member') <> 1
    or not exists (select 1 from public.organisations where id = current_setting('test.organisation')::uuid) then
    raise exception 'Membership grant failed';
  end if;
end $$;

select set_config('request.jwt.claim.sub', 'a02d8204-1fa5-4911-85ec-50ed89ff2b11', true);
do $$
begin
  if (select count(*) from public.organisation_audit_events where organisation_id = current_setting('test.organisation')::uuid
      and event_type = 'organisation.invitation_accepted') <> 1 then
    raise exception 'Acceptance audit record is missing or duplicated';
  end if;
end $$;

reset role;
select 'team invitation assertions passed' as result;
rollback;
