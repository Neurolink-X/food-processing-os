create schema food_identity;
revoke all on schema food_identity from public, anon, authenticated;
grant usage on schema food_identity to authenticated;

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 2 and 120),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.organisation_memberships (
  organisation_id uuid not null references public.organisations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (organisation_id, user_id)
);

create index organisation_memberships_user_idx
  on public.organisation_memberships (user_id, created_at);

create index organisations_creator_idx on public.organisations (created_by);

create table public.organisation_audit_events (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  actor_id uuid not null references auth.users (id) on delete restrict,
  event_type text not null check (event_type <> ''),
  occurred_at timestamptz not null default now()
);

create index organisation_audit_events_org_idx
  on public.organisation_audit_events (organisation_id, occurred_at);

create index organisation_audit_events_actor_idx on public.organisation_audit_events (actor_id);

alter table public.organisations enable row level security;
alter table public.organisation_memberships enable row level security;
alter table public.organisation_audit_events enable row level security;

revoke all on public.organisations, public.organisation_memberships, public.organisation_audit_events
  from public, anon, authenticated;
grant select on public.organisations, public.organisation_memberships, public.organisation_audit_events
  to authenticated;

create policy membership_read_self on public.organisation_memberships
  for select to authenticated using (user_id = (select auth.uid()));

create policy organisation_read_member on public.organisations
  for select to authenticated using (
    exists (
      select 1 from public.organisation_memberships as membership
      where membership.organisation_id = organisations.id
        and membership.user_id = (select auth.uid())
    )
  );

create policy organisation_audit_read_owner on public.organisation_audit_events
  for select to authenticated using (
    exists (
      select 1 from public.organisation_memberships as membership
      where membership.organisation_id = organisation_audit_events.organisation_id
        and membership.user_id = (select auth.uid())
        and membership.role = 'owner'
    )
  );

create function food_identity.create_organisation(organisation_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  new_id uuid;
begin
  if actor is null or not exists (
    select 1 from auth.users
    where id = actor and email_confirmed_at is not null
      and (banned_until is null or banned_until <= now())
  ) then
    raise exception 'An active, verified account is required' using errcode = '42501';
  end if;

  if organisation_name is null or char_length(btrim(organisation_name)) not between 2 and 120 then
    raise exception 'Invalid organisation name' using errcode = '22023';
  end if;

  insert into public.organisations (name, created_by)
    values (btrim(organisation_name), actor) returning id into new_id;
  insert into public.organisation_memberships (organisation_id, user_id, role)
    values (new_id, actor, 'owner');
  insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
    values (new_id, actor, 'organisation.created');

  return new_id;
end;
$$;

revoke all on function food_identity.create_organisation(text) from public, anon, authenticated;
grant execute on function food_identity.create_organisation(text) to authenticated;

create function public.create_organisation(organisation_name text)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select food_identity.create_organisation(organisation_name) $$;

revoke all on function public.create_organisation(text) from public, anon, authenticated;
grant execute on function public.create_organisation(text) to authenticated;
