create table public.ingredient_quality_reviewers (
  organisation_id uuid not null,
  user_id uuid not null,
  primary key (organisation_id,user_id),
  foreign key (organisation_id,user_id) references public.organisation_memberships(organisation_id,user_id) on delete cascade
);

create table public.ingredient_lot_releases (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references public.ingredient_stock_lots(id),
  reviewed_by uuid not null references auth.users(id),
  evidence_reference text not null check (char_length(evidence_reference) between 3 and 120),
  review_note text not null check (char_length(review_note) between 3 and 500),
  reviewed_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  withdrawn_by uuid references auth.users(id),
  withdrawal_note text,
  check ((withdrawn_at is null and withdrawn_by is null and withdrawal_note is null)
    or (withdrawn_at is not null and withdrawal_note is not null))
);
create unique index ingredient_lot_current_release_idx on public.ingredient_lot_releases(lot_id) where withdrawn_at is null;
create index ingredient_lot_release_history_idx on public.ingredient_lot_releases(lot_id,reviewed_at desc);
create index ingredient_lot_release_actor_idx on public.ingredient_lot_releases(reviewed_by);
create index ingredient_lot_withdrawal_actor_idx on public.ingredient_lot_releases(withdrawn_by);

alter table public.ingredient_quality_reviewers enable row level security;
alter table public.ingredient_lot_releases enable row level security;
revoke all on public.ingredient_quality_reviewers,public.ingredient_lot_releases from public,anon,authenticated;
grant select on public.ingredient_quality_reviewers,public.ingredient_lot_releases to authenticated;

create policy quality_reviewer_own_or_owner on public.ingredient_quality_reviewers for select to authenticated using (
  (select food_identity.verified_actor_email()) is not null and exists (
    select 1 from public.organisation_memberships as member
    where member.organisation_id = ingredient_quality_reviewers.organisation_id
      and (member.role = 'owner' or member.user_id = ingredient_quality_reviewers.user_id)
  )
);
create policy lot_release_supplier_read on public.ingredient_lot_releases for select to authenticated using (
  exists (select 1 from public.ingredient_stock_lots as lot where lot.id = ingredient_lot_releases.lot_id)
);

create function food_identity.set_ingredient_quality_reviewer(target_org uuid, reviewer uuid, enabled boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid;
begin
  perform 1 from public.organisations where id = target_org for update;
  actor := food_identity.require_team_role(target_org,array['owner']);
  if reviewer is null or enabled is null then raise exception 'Reviewer assignment is required' using errcode = '22023'; end if;
  if enabled then
    if not exists (
      select 1 from public.organisation_memberships as member join auth.users as account on account.id = member.user_id
      where member.organisation_id = target_org and member.user_id = reviewer
        and account.email_confirmed_at is not null and (account.banned_until is null or account.banned_until <= now())
    ) then raise exception 'Choose a verified member of this organisation' using errcode = '42501'; end if;
    insert into public.ingredient_quality_reviewers (organisation_id,user_id) values (target_org,reviewer)
      on conflict do nothing;
  else
    delete from public.ingredient_quality_reviewers where organisation_id = target_org and user_id = reviewer;
  end if;
  if found then
    insert into public.organisation_audit_events (organisation_id,actor_id,event_type)
      values (target_org,actor,case when enabled then 'ingredient.quality_assignment_granted' else 'ingredient.quality_assignment_revoked' end);
  end if;
end;
$$;

create function food_identity.enforce_ingredient_lot_release()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.status = 'available' and not exists (
    select 1 from public.ingredient_lot_releases where lot_id = new.id and withdrawn_at is null
  ) then raise exception 'Documented quality release required' using errcode = '55000'; end if;
  if new.status = 'hold' and tg_op = 'UPDATE' then
    update public.ingredient_lot_releases set withdrawn_at = now(), withdrawn_by = auth.uid(),
      withdrawal_note = coalesce(new.state_note, 'Lot placed on hold')
      where lot_id = new.id and withdrawn_at is null;
  end if;
  return new;
end;
$$;
revoke all on function food_identity.enforce_ingredient_lot_release() from public,anon,authenticated;

-- Earlier availability decisions did not require a linked evidence review.
update public.ingredient_stock_lots set status = 'hold', state_note = 'Documented quality release required'
where status = 'available';

create trigger enforce_ingredient_lot_release
  before insert or update of status on public.ingredient_stock_lots
  for each row execute function food_identity.enforce_ingredient_lot_release();

create function food_identity.release_ingredient_lot(target_lot uuid, evidence text, note text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  target_org uuid;
  actor uuid;
  lot public.ingredient_stock_lots%rowtype;
  active_release public.ingredient_lot_releases%rowtype;
  release_id uuid;
begin
  select listing.organisation_id into target_org from public.ingredient_stock_lots as stock
    join public.ingredient_listings as listing on listing.id = stock.listing_id where stock.id = target_lot;
  perform 1 from public.organisations where id = target_org for update;
  actor := food_identity.require_team_role(target_org,array['owner','manager','member']);
  if not exists (
    select 1 from public.ingredient_quality_reviewers where organisation_id = target_org and user_id = actor
  ) then raise exception 'Designated quality reviewer required' using errcode = '42501'; end if;
  if evidence is null or char_length(btrim(evidence)) not between 3 and 120
    or note is null or char_length(btrim(note)) not between 3 and 500
  then raise exception 'Review evidence and decision note required' using errcode = '22023'; end if;

  select * into lot from public.ingredient_stock_lots where id = target_lot;
  if lot.best_before < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Expired stock cannot be released' using errcode = '55000';
  end if;
  select * into active_release from public.ingredient_lot_releases where lot_id = target_lot and withdrawn_at is null;
  if found then
    if active_release.reviewed_by = actor and active_release.evidence_reference = btrim(evidence)
      and active_release.review_note = btrim(note) then return active_release.id; end if;
    raise exception 'A release is already active' using errcode = '55000';
  end if;
  insert into public.ingredient_lot_releases (lot_id,reviewed_by,evidence_reference,review_note)
    values (target_lot,actor,btrim(evidence),btrim(note)) returning id into release_id;
  update public.ingredient_stock_lots set status = 'available', state_note = btrim(note) where id = target_lot;
  insert into public.organisation_audit_events (organisation_id,actor_id,event_type)
    values (target_org,actor,'ingredient.quality_release_recorded');
  return release_id;
end;
$$;

create function public.set_ingredient_quality_reviewer(target_org uuid, reviewer uuid, enabled boolean)
returns void language sql set search_path = '' as $$ select food_identity.set_ingredient_quality_reviewer(target_org,reviewer,enabled) $$;
create function public.release_ingredient_lot(target_lot uuid, evidence text, note text)
returns uuid language sql set search_path = '' as $$ select food_identity.release_ingredient_lot(target_lot,evidence,note) $$;
revoke all on function public.set_ingredient_quality_reviewer(uuid,uuid,boolean),
  food_identity.set_ingredient_quality_reviewer(uuid,uuid,boolean),
  public.release_ingredient_lot(uuid,text,text),food_identity.release_ingredient_lot(uuid,text,text)
  from public,anon,authenticated;
grant execute on function public.set_ingredient_quality_reviewer(uuid,uuid,boolean),
  food_identity.set_ingredient_quality_reviewer(uuid,uuid,boolean),
  public.release_ingredient_lot(uuid,text,text),food_identity.release_ingredient_lot(uuid,text,text)
  to authenticated;
