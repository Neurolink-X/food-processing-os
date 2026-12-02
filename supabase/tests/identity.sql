begin;

-- Transaction-local fixtures. Nothing is retained when the test completes.
insert into auth.users (id, aud, role, email, email_confirmed_at)
values
  ('a1f003e0-70ea-4cad-ab67-27413a342113', 'authenticated', 'authenticated', 'identity-a@example.invalid', now()),
  ('a1f003e0-70ea-4cad-ab67-27413a342114', 'authenticated', 'authenticated', 'identity-b@example.invalid', now()),
  ('a1f003e0-70ea-4cad-ab67-27413a342115', 'authenticated', 'authenticated', 'identity-unverified@example.invalid', null);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a1f003e0-70ea-4cad-ab67-27413a342113', true);
select public.create_organisation('RLS test organisation');

do $$
begin
  if (select count(*) from public.organisations) <> 1
    or (select count(*) from public.organisation_memberships where role = 'owner') <> 1
    or (select count(*) from public.organisation_audit_events where event_type = 'organisation.created') <> 1
  then
    raise exception 'Owner, membership and audit visibility assertions failed';
  end if;
  begin
    update public.organisation_memberships set role = 'member';
    raise exception 'Direct membership write unexpectedly succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.create_organisation(' ');
    raise exception 'Invalid organisation name unexpectedly succeeded';
  exception when invalid_parameter_value then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'a1f003e0-70ea-4cad-ab67-27413a342114', true);
do $$
begin
  if exists (select 1 from public.organisations)
    or exists (select 1 from public.organisation_memberships)
    or exists (select 1 from public.organisation_audit_events)
  then
    raise exception 'Cross-tenant isolation failed';
  end if;
end $$;

select set_config('request.jwt.claim.sub', 'a1f003e0-70ea-4cad-ab67-27413a342115', true);
do $$
begin
  begin
    perform public.create_organisation('Unverified organisation');
    raise exception 'Unverified organisation creation unexpectedly succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  begin
    perform public.create_organisation('Anonymous organisation');
    raise exception 'Anonymous organisation creation unexpectedly succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'identity assertions passed' as result;
rollback;
