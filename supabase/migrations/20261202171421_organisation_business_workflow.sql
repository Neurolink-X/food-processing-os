alter table public.organisation_memberships drop constraint organisation_memberships_role_check;
alter table public.organisation_memberships add constraint organisation_memberships_role_check
  check (role in ('owner', 'manager', 'member'));

create table public.organisation_business_profiles (
  organisation_id uuid primary key references public.organisations(id) on delete cascade,
  legal_name text not null check (char_length(legal_name) between 2 and 120),
  business_type text not null check (business_type in ('buyer', 'supplier', 'manufacturer', 'farmer_fpo', 'service_provider')),
  city text not null check (char_length(city) between 2 and 80),
  region text not null check (char_length(region) between 2 and 80),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);

create table public.organisation_business_reviews (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  revision integer not null check (revision > 0),
  profile_snapshot jsonb not null,
  requested_by uuid not null references auth.users(id),
  requested_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'approved', 'changes_requested')),
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  decision_note text,
  check (
    (status = 'pending' and decided_by is null and decided_at is null and decision_note is null)
    or (status <> 'pending' and decided_by is not null and decided_at is not null
      and decision_note is not null and char_length(decision_note) between 3 and 500)
  ),
  unique (organisation_id, revision)
);

create index organisation_business_reviews_queue_idx on public.organisation_business_reviews (status, requested_at);
create index organisation_business_reviews_requester_idx on public.organisation_business_reviews (requested_by);
create index organisation_business_reviews_reviewer_idx on public.organisation_business_reviews (decided_by);

create table food_identity.business_reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table food_identity.business_reviewers enable row level security;
revoke all on food_identity.business_reviewers from public, anon, authenticated;

create function food_identity.is_business_reviewer()
returns boolean language sql stable security definer set search_path = ''
as $$
  select food_identity.verified_actor_email() is not null
    and exists (select 1 from food_identity.business_reviewers where user_id = (select auth.uid()))
$$;
revoke all on function food_identity.is_business_reviewer() from public, anon, authenticated;
grant execute on function food_identity.is_business_reviewer() to authenticated;

alter table public.organisation_business_profiles enable row level security;
alter table public.organisation_business_reviews enable row level security;
revoke all on public.organisation_business_profiles, public.organisation_business_reviews from public, anon, authenticated;
grant select on public.organisation_business_profiles, public.organisation_business_reviews to authenticated;

create policy business_profile_member_read on public.organisation_business_profiles for select to authenticated
  using (
    (select food_identity.verified_actor_email()) is not null
    and exists (select 1 from public.organisation_memberships where organisation_id = organisation_business_profiles.organisation_id)
  );

create policy business_review_participant_read on public.organisation_business_reviews for select to authenticated
  using (
    (select food_identity.is_business_reviewer())
    or (
      (select food_identity.verified_actor_email()) is not null
      and exists (select 1 from public.organisation_memberships where organisation_id = organisation_business_reviews.organisation_id)
    )
  );

create function food_identity.require_team_role(target_org uuid, allowed_roles text[])
returns uuid language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if food_identity.verified_actor_email() is null or not exists (
    select 1 from public.organisation_memberships
    where organisation_id = target_org and user_id = actor and role = any(allowed_roles)
  ) then
    raise exception 'Organisation permission required' using errcode = '42501';
  end if;
  return actor;
end;
$$;
revoke all on function food_identity.require_team_role(uuid,text[]) from public, anon, authenticated;

create function food_identity.organisation_roster(target_org uuid)
returns table (member_id uuid, email text, member_role text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform food_identity.require_team_role(target_org, array['owner']);
  return query
    select membership.user_id, account.email::text, membership.role
    from public.organisation_memberships as membership
    join auth.users as account on account.id = membership.user_id
    where membership.organisation_id = target_org
    order by membership.created_at, membership.user_id;
end;
$$;

create function food_identity.set_organisation_role(target_org uuid, target_member uuid, new_role text)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := food_identity.require_team_role(target_org, array['owner']);
begin
  if new_role is null or new_role not in ('manager', 'member') then
    raise exception 'Unsupported role' using errcode = '22023';
  end if;
  perform 1 from public.organisations where id = target_org for update;
  update public.organisation_memberships set role = new_role
  where organisation_id = target_org and user_id = target_member and role <> 'owner' and role <> new_role;
  if found then
    insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
      values (target_org, actor, 'organisation.member_role_updated');
  elsif not exists (
    select 1 from public.organisation_memberships
    where organisation_id = target_org and user_id = target_member and role = new_role
  ) then
    raise exception 'Member cannot be changed' using errcode = '42501';
  end if;
end;
$$;

create function food_identity.save_business_profile(
  target_org uuid, expected_revision integer, profile_name text, profile_type text, profile_city text, profile_region text
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  old_profile public.organisation_business_profiles%rowtype;
begin
  perform food_identity.require_team_role(target_org, array['owner','manager']);
  perform 1 from public.organisations where id = target_org for update;
  actor := food_identity.require_team_role(target_org, array['owner','manager']);
  select * into old_profile from public.organisation_business_profiles where organisation_id = target_org;
  if coalesce(old_profile.revision, 0) <> expected_revision or expected_revision is null then
    raise exception 'Profile was modified' using errcode = '40001';
  end if;
  if exists (select 1 from public.organisation_business_reviews where organisation_id = target_org and status = 'pending') then
    raise exception 'A review is in progress' using errcode = '55000';
  end if;

  insert into public.organisation_business_profiles as profile (organisation_id, legal_name, business_type, city, region)
  values (target_org, btrim(profile_name), profile_type, btrim(profile_city), btrim(profile_region))
  on conflict (organisation_id) do update
  set legal_name = excluded.legal_name, business_type = excluded.business_type, city = excluded.city,
      region = excluded.region, revision = profile.revision + 1, updated_at = now()
  where (profile.legal_name, profile.business_type, profile.city, profile.region)
    is distinct from (excluded.legal_name, excluded.business_type, excluded.city, excluded.region);
  if found then
    insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
      values (target_org, actor, 'organisation.business_profile_saved');
  end if;
end;
$$;

create function food_identity.submit_business_review(target_org uuid, target_revision integer)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := food_identity.require_team_role(target_org, array['owner']);
  profile public.organisation_business_profiles%rowtype;
  review_id uuid;
begin
  perform 1 from public.organisations where id = target_org for update;
  select * into profile from public.organisation_business_profiles where organisation_id = target_org;
  if not found or profile.revision is distinct from target_revision then
    raise exception 'Save or refresh the profile first' using errcode = '55000';
  end if;
  insert into public.organisation_business_reviews (organisation_id, revision, profile_snapshot, requested_by)
  values (target_org, profile.revision, jsonb_build_object(
    'legal_name', profile.legal_name, 'business_type', profile.business_type, 'city', profile.city, 'region', profile.region
  ), actor)
  on conflict (organisation_id, revision) do nothing returning id into review_id;
  if found then
    insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
      values (target_org, actor, 'organisation.business_review_submitted');
  else
    select id into review_id from public.organisation_business_reviews
    where organisation_id = target_org and revision = target_revision and status = 'pending';
    if not found then
      raise exception 'Revise the profile before resubmitting' using errcode = '55000';
    end if;
  end if;
  return review_id;
end;
$$;

create function food_identity.decide_business_review(target_review uuid, decision text, reviewer_note text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  review public.organisation_business_reviews%rowtype;
  note text := btrim(reviewer_note);
begin
  if not food_identity.is_business_reviewer() then
    raise exception 'Reviewer permission required' using errcode = '42501';
  end if;
  if decision is null or decision not in ('approved', 'changes_requested')
    or note is null or char_length(note) not between 3 and 500 then
    raise exception 'Invalid review outcome' using errcode = '22023';
  end if;
  select * into review from public.organisation_business_reviews where id = target_review for update;
  if not found or review.status <> 'pending' or exists (
    select 1 from public.organisation_memberships
    where organisation_id = review.organisation_id and user_id = actor
  ) then
    raise exception 'Review unavailable for this reviewer' using errcode = '42501';
  end if;
  update public.organisation_business_reviews set status = decision, decision_note = note,
    decided_by = actor, decided_at = now() where id = target_review;
  insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
    values (review.organisation_id, actor, 'organisation.business_review_' || decision);
end;
$$;

create function public.organisation_roster(target_org uuid)
returns table (member_id uuid, email text, member_role text) language sql stable set search_path = ''
as $$ select * from food_identity.organisation_roster(target_org) $$;
create function public.set_organisation_role(target_org uuid, target_member uuid, new_role text)
returns void language sql set search_path = ''
as $$ select food_identity.set_organisation_role(target_org, target_member, new_role) $$;
create function public.save_business_profile(
  target_org uuid, expected_revision integer, profile_name text, profile_type text, profile_city text, profile_region text
)
returns void language sql set search_path = ''
as $$ select food_identity.save_business_profile(target_org, expected_revision, profile_name, profile_type, profile_city, profile_region) $$;
create function public.submit_business_review(target_org uuid, target_revision integer)
returns uuid language sql set search_path = ''
as $$ select food_identity.submit_business_review(target_org, target_revision) $$;
create function public.decide_business_review(target_review uuid, decision text, reviewer_note text)
returns void language sql set search_path = ''
as $$ select food_identity.decide_business_review(target_review, decision, reviewer_note) $$;
create function public.can_review_business_profiles()
returns boolean language sql stable set search_path = ''
as $$ select food_identity.is_business_reviewer() $$;

revoke all on function
  food_identity.organisation_roster(uuid),
  food_identity.set_organisation_role(uuid,uuid,text),
  food_identity.save_business_profile(uuid,integer,text,text,text,text),
  food_identity.submit_business_review(uuid,integer),
  food_identity.decide_business_review(uuid,text,text),
  public.organisation_roster(uuid),
  public.set_organisation_role(uuid,uuid,text),
  public.save_business_profile(uuid,integer,text,text,text,text),
  public.submit_business_review(uuid,integer),
  public.decide_business_review(uuid,text,text),
  public.can_review_business_profiles()
from public, anon, authenticated;
grant execute on function
  food_identity.organisation_roster(uuid),
  food_identity.set_organisation_role(uuid,uuid,text),
  food_identity.save_business_profile(uuid,integer,text,text,text,text),
  food_identity.submit_business_review(uuid,integer),
  food_identity.decide_business_review(uuid,text,text),
  public.organisation_roster(uuid),
  public.set_organisation_role(uuid,uuid,text),
  public.save_business_profile(uuid,integer,text,text,text,text),
  public.submit_business_review(uuid,integer),
  public.decide_business_review(uuid,text,text),
  public.can_review_business_profiles()
to authenticated;
