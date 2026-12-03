create table public.harvest_collection_centres (
  id uuid primary key,
  organisation_id uuid not null references public.organisations(id),
  name text not null check (char_length(name) between 2 and 120),
  address text not null check (char_length(address) between 10 and 500),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index collection_centres_org_idx on public.harvest_collection_centres (organisation_id,created_at desc);

create table public.harvest_pickups (
  id uuid primary key,
  enquiry_id uuid not null references public.harvest_enquiries(id),
  centre_id uuid not null references public.harvest_collection_centres(id),
  centre_name text not null,
  centre_address text not null,
  pickup_on date not null check (isfinite(pickup_on)),
  planned_kg numeric(12,3) not null check (planned_kg > 0),
  status text not null default 'proposed' check (status in ('proposed','confirmed','weighed','accepted','rejected','cancelled')),
  gross_kg numeric(12,3),
  tare_kg numeric(12,3),
  net_kg numeric(12,3) generated always as (gross_kg - tare_kg) stored,
  weighment_reference text check (char_length(weighment_reference) between 3 and 120),
  weighed_at timestamptz,
  receipt_note text check (char_length(receipt_note) between 3 and 500),
  receipt_at timestamptz,
  cancellation_note text check (char_length(cancellation_note) between 3 and 500),
  created_at timestamptz not null default now(),
  check ((status in ('weighed','accepted','rejected')) =
    (gross_kg is not null and tare_kg is not null and weighment_reference is not null and weighed_at is not null)),
  check (gross_kg is null or (gross_kg > tare_kg and tare_kg >= 0)),
  check ((status in ('accepted','rejected')) = (receipt_note is not null and receipt_at is not null)),
  check ((status = 'cancelled') = (cancellation_note is not null))
);
create unique index harvest_pickup_live_enquiry_idx on public.harvest_pickups(enquiry_id) where status <> 'cancelled';
create index harvest_pickup_enquiry_idx on public.harvest_pickups(enquiry_id,created_at desc);
create index harvest_pickup_centre_idx on public.harvest_pickups(centre_id,pickup_on);

alter table public.harvest_collection_centres enable row level security;
alter table public.harvest_pickups enable row level security;
revoke all on public.harvest_collection_centres,public.harvest_pickups from public,anon,authenticated;
grant select on public.harvest_collection_centres,public.harvest_pickups to authenticated;
create policy collection_centre_supplier_read on public.harvest_collection_centres for select to authenticated using (
  (select food_identity.verified_actor_email()) is not null and exists (
    select 1 from public.organisation_memberships as member where member.organisation_id = harvest_collection_centres.organisation_id
  )
);
create policy pickup_participants_read on public.harvest_pickups for select to authenticated using (
  exists (select 1 from public.harvest_enquiries as enquiry where enquiry.id = harvest_pickups.enquiry_id)
);

create function food_identity.save_harvest_centre(target_org uuid,centre_key uuid,centre_name text,centre_address text,should_close boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid;
begin
  perform 1 from public.organisations where id=target_org for update;
  actor := food_identity.require_team_role(target_org,array['owner','manager']);
  if centre_key is null or should_close is null then raise exception 'Centre operation required' using errcode='22023'; end if;
  if should_close then
    update public.harvest_collection_centres set closed_at=now()
      where id=centre_key and organisation_id=target_org and closed_at is null;
    if not found and not exists (select 1 from public.harvest_collection_centres where id=centre_key and organisation_id=target_org) then
      raise exception 'Collection centre unavailable' using errcode='42501';
    end if;
  else
    if not food_identity.harvest_supplier_eligible(target_org) then
      raise exception 'An eligible farmer or FPO is required' using errcode='55000';
    end if;
    insert into public.harvest_collection_centres(id,organisation_id,name,address)
      values (centre_key,target_org,btrim(centre_name),btrim(centre_address)) on conflict (id) do nothing;
    if not found and not exists (select 1 from public.harvest_collection_centres where id=centre_key and organisation_id=target_org
      and name=btrim(centre_name) and address=btrim(centre_address)) then
      raise exception 'Centre key already used' using errcode='22023';
    end if;
  end if;
  if found then
    insert into public.organisation_audit_events(organisation_id,actor_id,event_type)
      values (target_org,actor,case when should_close then 'harvest.centre_closed' else 'harvest.centre_created' end);
  end if;
end;
$$;

create function food_identity.propose_harvest_pickup(target_enquiry uuid,pickup_key uuid,target_centre uuid,pickup_date date)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare enquiry public.harvest_enquiries%rowtype; offer public.harvest_offers%rowtype;
  centre public.harvest_collection_centres%rowtype; actor uuid;
begin
  select * into enquiry from public.harvest_enquiries where id=target_enquiry;
  perform 1 from public.organisations where id in (enquiry.supplier_id,enquiry.buyer_id) order by id for update;
  actor := food_identity.require_team_role(enquiry.supplier_id,array['owner','manager']);
  select * into enquiry from public.harvest_enquiries where id=target_enquiry;
  select * into offer from public.harvest_offers where id=enquiry.offer_id;
  select * into centre from public.harvest_collection_centres where id=target_centre and organisation_id=enquiry.supplier_id;
  if pickup_key is null or pickup_date is null or not isfinite(pickup_date) then
    raise exception 'Pickup date and key required' using errcode='22023';
  end if;
  if exists (select 1 from public.harvest_pickups where id=pickup_key and enquiry_id=target_enquiry
    and centre_id=target_centre and pickup_on=pickup_date) then return pickup_key; end if;
  if centre.id is null or centre.closed_at is not null or enquiry.destination_country <> 'IN'
    or enquiry.closed_at is not null or enquiry.responded_at is null or offer.closed_at is not null
    or pickup_date < greatest(offer.available_from,(now() at time zone 'Asia/Kolkata')::date)
    or pickup_date > least(offer.available_through,enquiry.required_by)
    or not food_identity.harvest_supplier_eligible(enquiry.supplier_id) then
    raise exception 'This enquiry, collection centre or date is unavailable' using errcode='55000';
  end if;
  insert into public.harvest_pickups(id,enquiry_id,centre_id,centre_name,centre_address,pickup_on,planned_kg)
    values (pickup_key,target_enquiry,target_centre,centre.name,centre.address,pickup_date,enquiry.requested_kg);
  insert into public.organisation_audit_events(organisation_id,actor_id,event_type)
    values (enquiry.supplier_id,actor,'harvest.pickup_proposed');
  return pickup_key;
end;
$$;

create function food_identity.advance_harvest_pickup(target_pickup uuid,operation text,gross numeric,tare numeric,evidence text)
returns void language plpgsql security definer set search_path = ''
as $$
declare pickup public.harvest_pickups%rowtype; enquiry public.harvest_enquiries%rowtype;
  offer public.harvest_offers%rowtype; actor uuid; org uuid; other_org uuid;
  committed numeric; detail text:=btrim(evidence);
  today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
  select * into pickup from public.harvest_pickups where id=target_pickup;
  select * into enquiry from public.harvest_enquiries where id=pickup.enquiry_id;
  perform 1 from public.organisations where id in (enquiry.supplier_id,enquiry.buyer_id) order by id for update;
  select * into pickup from public.harvest_pickups where id=target_pickup;
  select * into enquiry from public.harvest_enquiries where id=pickup.enquiry_id;
  if operation in ('confirmed','accepted','rejected') or (operation='cancelled' and exists (
    select 1 from public.organisation_memberships where organisation_id=enquiry.buyer_id
      and user_id=(select auth.uid()) and role in ('owner','manager')
  )) then
    org := enquiry.buyer_id; other_org := enquiry.supplier_id;
  elsif operation in ('weighed','cancelled') then
    org := enquiry.supplier_id; other_org := enquiry.buyer_id;
  else raise exception 'Unknown pickup operation' using errcode='22023'; end if;
  actor := food_identity.require_team_role(org,array['owner','manager']);
  if exists (select 1 from public.organisation_memberships where organisation_id=other_org and user_id=actor) then
    raise exception 'Pickup handoff requires independent parties' using errcode='42501';
  end if;
  if pickup.status=operation and (
    operation='confirmed'
    or (operation='weighed' and pickup.gross_kg=gross and pickup.tare_kg=tare and pickup.weighment_reference=detail)
    or (operation in ('accepted','rejected') and pickup.receipt_note=detail)
    or (operation='cancelled' and pickup.cancellation_note=detail)
  ) then return; end if;

  if operation='confirmed' and pickup.status='proposed' then
    select * into offer from public.harvest_offers where id=enquiry.offer_id;
    select coalesce(sum(case when booked.status='confirmed' then booked.planned_kg else booked.net_kg end),0)
      into committed from public.harvest_pickups as booked
      join public.harvest_enquiries as request on request.id=booked.enquiry_id
      where request.offer_id=offer.id and booked.status in ('confirmed','weighed','accepted','rejected');
    if pickup.pickup_on < today or enquiry.closed_at is not null or offer.closed_at is not null
      or committed+pickup.planned_kg > offer.estimated_kg
      or not exists (select 1 from public.harvest_collection_centres where id=pickup.centre_id and closed_at is null)
      or not food_identity.harvest_supplier_eligible(enquiry.supplier_id) then
      raise exception 'Pickup no longer has available capacity' using errcode='55000';
    end if;
    update public.harvest_pickups set status=operation where id=target_pickup;
  elsif operation='weighed' and pickup.status='confirmed' then
    if today < pickup.pickup_on then raise exception 'Scheduled pickup date has not arrived' using errcode='55000'; end if;
    if gross is null or tare is null or gross<=tare or tare<0 or gross>=1000000000
      or gross<>round(gross,3) or tare<>round(tare,3) or detail is null or char_length(detail) not between 3 and 120 then
      raise exception 'Enter valid gross, tare and weighment reference' using errcode='22023';
    end if;
    update public.harvest_pickups set status=operation,gross_kg=gross,tare_kg=tare,
      weighment_reference=detail,weighed_at=now() where id=target_pickup;
  elsif operation in ('accepted','rejected') and pickup.status='weighed' then
    if detail is null or char_length(detail) not between 3 and 500 then
      raise exception 'Receipt decision note required' using errcode='22023';
    end if;
    update public.harvest_pickups set status=operation,receipt_note=detail,receipt_at=now() where id=target_pickup;
  elsif operation='cancelled' and pickup.status in ('proposed','confirmed') then
    if detail is null or char_length(detail) not between 3 and 500 then
      raise exception 'Cancellation note required' using errcode='22023';
    end if;
    update public.harvest_pickups set status=operation,cancellation_note=detail where id=target_pickup;
  else raise exception 'Pickup state changed or operation unavailable' using errcode='55000'; end if;
  insert into public.organisation_audit_events(organisation_id,actor_id,event_type)
    values (org,actor,'harvest.pickup_' || operation);
end;
$$;

create function food_identity.protect_open_pickup()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.closed_at is not null and old.closed_at is null and exists (
    select 1 from public.harvest_pickups where enquiry_id=new.id and status in ('proposed','confirmed','weighed')
  ) then raise exception 'Resolve the outstanding pickup before closing the enquiry' using errcode='55000'; end if;
  return new;
end;
$$;
revoke all on function food_identity.protect_open_pickup() from public,anon,authenticated;
create trigger protect_open_pickup before update of closed_at on public.harvest_enquiries
  for each row execute function food_identity.protect_open_pickup();

create function public.save_harvest_centre(target_org uuid,centre_key uuid,centre_name text,centre_address text,should_close boolean)
returns void language sql set search_path = '' as $$ select food_identity.save_harvest_centre(target_org,centre_key,centre_name,centre_address,should_close) $$;
revoke all on function public.save_harvest_centre(uuid,uuid,text,text,boolean),food_identity.save_harvest_centre(uuid,uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.save_harvest_centre(uuid,uuid,text,text,boolean),food_identity.save_harvest_centre(uuid,uuid,text,text,boolean) to authenticated;

create function public.propose_harvest_pickup(target_enquiry uuid,pickup_key uuid,target_centre uuid,pickup_date date)
returns uuid language sql set search_path = '' as $$ select food_identity.propose_harvest_pickup(target_enquiry,pickup_key,target_centre,pickup_date) $$;
revoke all on function public.propose_harvest_pickup(uuid,uuid,uuid,date),food_identity.propose_harvest_pickup(uuid,uuid,uuid,date) from public,anon,authenticated;
grant execute on function public.propose_harvest_pickup(uuid,uuid,uuid,date),food_identity.propose_harvest_pickup(uuid,uuid,uuid,date) to authenticated;

create function public.advance_harvest_pickup(target_pickup uuid,operation text,gross numeric,tare numeric,evidence text)
returns void language sql set search_path = '' as $$ select food_identity.advance_harvest_pickup(target_pickup,operation,gross,tare,evidence) $$;
revoke all on function public.advance_harvest_pickup(uuid,text,numeric,numeric,text),food_identity.advance_harvest_pickup(uuid,text,numeric,numeric,text) from public,anon,authenticated;
grant execute on function public.advance_harvest_pickup(uuid,text,numeric,numeric,text),food_identity.advance_harvest_pickup(uuid,text,numeric,numeric,text) to authenticated;
