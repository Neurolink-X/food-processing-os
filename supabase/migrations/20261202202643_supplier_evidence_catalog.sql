create table public.supplier_evidence (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id),
  profile_revision integer not null,
  issuer text not null check (char_length(issuer) between 2 and 120),
  reference text not null check (char_length(reference) between 3 and 120),
  valid_through date not null check (isfinite(valid_through)),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  status text not null default 'pending' check (status in ('pending','approved','rejected','revoked')),
  decision_note text check (char_length(decision_note) between 3 and 500),
  created_at timestamptz not null default now()
);
create index supplier_evidence_reviewer_idx on public.supplier_evidence (reviewed_by);
create index supplier_evidence_org_idx on public.supplier_evidence (organisation_id, profile_revision, valid_through);
create index supplier_evidence_queue_idx on public.supplier_evidence (created_at, id) where status in ('pending','approved');

create table public.ingredient_listings (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id),
  name text not null check (char_length(name) between 2 and 120),
  description text not null check (char_length(description) between 10 and 1000),
  minimum_kg numeric(12,3) not null check (minimum_kg > 0),
  price_inr_per_kg numeric(12,2) not null check (price_inr_per_kg > 0),
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create index ingredient_listings_org_idx on public.ingredient_listings (organisation_id, created_at);
create index ingredient_listings_public_idx on public.ingredient_listings (created_at desc, id) where published;

alter table public.supplier_evidence enable row level security;
alter table public.ingredient_listings enable row level security;
revoke all on public.supplier_evidence, public.ingredient_listings from public, anon, authenticated;
grant select on public.supplier_evidence, public.ingredient_listings to authenticated;

create policy supplier_evidence_read on public.supplier_evidence for select to authenticated using (
  (select food_identity.is_business_reviewer()) or (
    (select food_identity.verified_actor_email()) is not null
    and exists (select 1 from public.organisation_memberships where organisation_id = supplier_evidence.organisation_id)
  )
);
create policy ingredient_listings_read on public.ingredient_listings for select to authenticated using (
  (select food_identity.verified_actor_email()) is not null
  and exists (select 1 from public.organisation_memberships where organisation_id = ingredient_listings.organisation_id)
);

create function food_identity.supplier_is_eligible(target_org uuid)
returns boolean language sql stable set search_path = ''
as $$
  select exists (
    select 1 from public.organisation_business_profiles as profile
    join public.organisation_business_reviews as review
      on review.organisation_id = profile.organisation_id and review.revision = profile.revision
    join public.supplier_evidence as evidence
      on evidence.organisation_id = profile.organisation_id and evidence.profile_revision = profile.revision
    where profile.organisation_id = target_org and profile.business_type in ('supplier','manufacturer','farmer_fpo')
      and review.status = 'approved' and evidence.status = 'approved'
      and evidence.valid_through >= (now() at time zone 'Asia/Kolkata')::date
  )
$$;
revoke all on function food_identity.supplier_is_eligible(uuid) from public, anon, authenticated;

create function food_identity.submit_supplier_evidence(target_org uuid, issuer_name text, evidence_reference text, expiry date)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := food_identity.require_team_role(target_org, array['owner']);
  current_revision integer;
  evidence_id uuid;
begin
  perform 1 from public.organisations where id = target_org for update;
  select profile.revision into current_revision
    from public.organisation_business_profiles as profile
    join public.organisation_business_reviews as review
      on review.organisation_id = profile.organisation_id and review.revision = profile.revision
    where profile.organisation_id = target_org and profile.business_type in ('supplier','manufacturer','farmer_fpo')
      and review.status = 'approved';
  if not found or expiry is null or expiry < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Current supplier profile approval and valid expiry required' using errcode = '55000';
  end if;
  select id into evidence_id from public.supplier_evidence
  where organisation_id = target_org and profile_revision = current_revision and status = 'pending'
    and issuer = btrim(issuer_name) and reference = btrim(evidence_reference) and valid_through = expiry;
  if found then return evidence_id; end if;
  insert into public.supplier_evidence (organisation_id, profile_revision, issuer, reference, valid_through)
    values (target_org, current_revision, btrim(issuer_name), btrim(evidence_reference), expiry) returning id into evidence_id;
  insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
    values (target_org, actor, 'supplier.evidence_submitted');
  return evidence_id;
end;
$$;

create function food_identity.decide_supplier_evidence(target_evidence uuid, decision text, note text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  evidence public.supplier_evidence%rowtype;
  target_org uuid;
begin
  if not food_identity.is_business_reviewer() then
    raise exception 'Reviewer permission required' using errcode = '42501';
  end if;
  if decision is null or decision not in ('approved','rejected','revoked')
    or note is null or char_length(btrim(note)) not between 3 and 500 then
    raise exception 'Invalid evidence decision' using errcode = '22023';
  end if;
  select organisation_id into target_org from public.supplier_evidence where id = target_evidence;
  perform 1 from public.organisations where id = target_org for update;
  select * into evidence from public.supplier_evidence where id = target_evidence for update;
  if not found or exists (select 1 from public.organisation_memberships where organisation_id = target_org and user_id = actor)
    or not ((evidence.status = 'pending' and decision in ('approved','rejected'))
      or (evidence.status = 'approved' and decision = 'revoked')) then
    raise exception 'Evidence unavailable for this decision' using errcode = '42501';
  end if;
  if decision = 'approved' and (
    evidence.valid_through < (now() at time zone 'Asia/Kolkata')::date
    or not exists (
      select 1 from public.organisation_business_profiles as profile
      join public.organisation_business_reviews as review
        on review.organisation_id = profile.organisation_id and review.revision = profile.revision
      where profile.organisation_id = target_org and profile.revision = evidence.profile_revision and review.status = 'approved'
    )
  ) then
    raise exception 'Evidence is expired or its profile revision has changed' using errcode = '55000';
  end if;
  update public.supplier_evidence set status = decision, decision_note = btrim(note),
    reviewed_by = actor, reviewed_at = now() where id = target_evidence;
  insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
    values (target_org, actor, 'supplier.evidence_' || decision);
end;
$$;

create function food_identity.create_ingredient_listing(target_org uuid, listing_name text, summary text, min_kg numeric, price_inr numeric)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := food_identity.require_team_role(target_org, array['owner','manager']);
  listing_id uuid;
begin
  perform 1 from public.organisations where id = target_org for update;
  perform food_identity.require_team_role(target_org, array['owner','manager']);
  if not exists (select 1 from public.organisation_business_profiles where organisation_id = target_org
    and business_type in ('supplier','manufacturer','farmer_fpo')) then
    raise exception 'A supplier business profile is required' using errcode = '55000';
  end if;
  if min_kg is null or price_inr is null or min_kg <= 0 or min_kg >= 1000000000
    or price_inr <= 0 or price_inr >= 10000000000
    or min_kg <> round(min_kg, 3) or price_inr <> round(price_inr, 2) then
    raise exception 'Invalid quantity or price' using errcode = '22023';
  end if;
  insert into public.ingredient_listings (organisation_id, name, description, minimum_kg, price_inr_per_kg)
    values (target_org, btrim(listing_name), btrim(summary), min_kg, price_inr) returning id into listing_id;
  insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
    values (target_org, actor, 'catalog.ingredient_draft_created');
  return listing_id;
end;
$$;

create function food_identity.set_ingredient_published(target_listing uuid, should_publish boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare target_org uuid; actor uuid;
begin
  select organisation_id into target_org from public.ingredient_listings where id = target_listing;
  actor := food_identity.require_team_role(target_org, array['owner']);
  perform 1 from public.organisations where id = target_org for update;
  if should_publish is null or (should_publish and not food_identity.supplier_is_eligible(target_org)) then
    raise exception 'Valid approved evidence is required to publish' using errcode = '55000';
  end if;
  update public.ingredient_listings set published = should_publish
    where id = target_listing and published is distinct from should_publish;
  if found then
    insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
      values (target_org, actor, case when should_publish then 'catalog.ingredient_published' else 'catalog.ingredient_unpublished' end);
  end if;
end;
$$;

create function food_identity.public_ingredients()
returns table (id uuid, name text, description text, minimum_kg numeric, price_inr_per_kg numeric, supplier_name text)
language sql stable security definer set search_path = ''
as $$
  select listing.id, listing.name, listing.description, listing.minimum_kg,
    listing.price_inr_per_kg, profile.legal_name
  from public.ingredient_listings as listing
  join public.organisation_business_profiles as profile on profile.organisation_id = listing.organisation_id
  where listing.published and food_identity.supplier_is_eligible(listing.organisation_id)
  order by listing.created_at desc, listing.id limit 50
$$;
revoke all on function food_identity.public_ingredients() from public, anon, authenticated;
grant usage on schema food_identity to anon;
grant execute on function food_identity.public_ingredients() to anon, authenticated;

create function public.public_ingredients()
returns table (id uuid, name text, description text, minimum_kg numeric, price_inr_per_kg numeric, supplier_name text)
language sql stable set search_path = '' as $$ select * from food_identity.public_ingredients() $$;
revoke all on function public.public_ingredients() from public, anon, authenticated;
grant execute on function public.public_ingredients() to anon, authenticated;

create function public.submit_supplier_evidence(target_org uuid, issuer_name text, evidence_reference text, expiry date)
returns uuid language sql set search_path = '' as $$ select food_identity.submit_supplier_evidence(target_org,issuer_name,evidence_reference,expiry) $$;
revoke all on function public.submit_supplier_evidence(uuid,text,text,date), food_identity.submit_supplier_evidence(uuid,text,text,date) from public, anon, authenticated;
grant execute on function public.submit_supplier_evidence(uuid,text,text,date), food_identity.submit_supplier_evidence(uuid,text,text,date) to authenticated;

create function public.decide_supplier_evidence(target_evidence uuid, decision text, note text)
returns void language sql set search_path = '' as $$ select food_identity.decide_supplier_evidence(target_evidence,decision,note) $$;
revoke all on function public.decide_supplier_evidence(uuid,text,text), food_identity.decide_supplier_evidence(uuid,text,text) from public, anon, authenticated;
grant execute on function public.decide_supplier_evidence(uuid,text,text), food_identity.decide_supplier_evidence(uuid,text,text) to authenticated;

create function public.create_ingredient_listing(target_org uuid, listing_name text, summary text, min_kg numeric, price_inr numeric)
returns uuid language sql set search_path = '' as $$ select food_identity.create_ingredient_listing(target_org,listing_name,summary,min_kg,price_inr) $$;
revoke all on function public.create_ingredient_listing(uuid,text,text,numeric,numeric), food_identity.create_ingredient_listing(uuid,text,text,numeric,numeric) from public, anon, authenticated;
grant execute on function public.create_ingredient_listing(uuid,text,text,numeric,numeric), food_identity.create_ingredient_listing(uuid,text,text,numeric,numeric) to authenticated;

create function public.set_ingredient_published(target_listing uuid, should_publish boolean)
returns void language sql set search_path = '' as $$ select food_identity.set_ingredient_published(target_listing,should_publish) $$;
revoke all on function public.set_ingredient_published(uuid,boolean), food_identity.set_ingredient_published(uuid,boolean) from public, anon, authenticated;
grant execute on function public.set_ingredient_published(uuid,boolean), food_identity.set_ingredient_published(uuid,boolean) to authenticated;
