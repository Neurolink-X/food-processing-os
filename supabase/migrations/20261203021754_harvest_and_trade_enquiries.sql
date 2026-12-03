create table public.harvest_offers (
  id uuid primary key,
  organisation_id uuid not null references public.organisations(id),
  crop text not null check (char_length(crop) between 2 and 120),
  grade text not null check (char_length(grade) between 2 and 80),
  collection_place text not null check (char_length(collection_place) between 2 and 120),
  available_from date not null check (isfinite(available_from)),
  available_through date not null check (isfinite(available_through)),
  estimated_kg numeric(12,3) not null check (estimated_kg > 0),
  indicative_inr_per_kg numeric(12,2) not null check (indicative_inr_per_kg > 0),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  check (available_through >= available_from)
);
create index harvest_offers_org_idx on public.harvest_offers(organisation_id,created_at desc);
create index harvest_offers_availability_idx on public.harvest_offers(available_through,available_from,id) where closed_at is null;

create table public.harvest_enquiries (
  id uuid primary key,
  offer_id uuid not null references public.harvest_offers(id),
  buyer_id uuid not null references public.organisations(id),
  supplier_id uuid not null references public.organisations(id),
  crop text not null,
  requested_kg numeric(12,3) not null check (requested_kg > 0),
  destination_country text not null check (destination_country in (
    'AD','AE','AF','AG','AI','AL','AM','AO','AQ','AR','AS','AT','AU','AW','AX','AZ',
    'BA','BB','BD','BE','BF','BG','BH','BI','BJ','BL','BM','BN','BO','BQ','BR','BS',
    'BT','BV','BW','BY','BZ','CA','CC','CD','CF','CG','CH','CI','CK','CL','CM','CN',
    'CO','CR','CU','CV','CW','CX','CY','CZ','DE','DJ','DK','DM','DO','DZ','EC','EE',
    'EG','EH','ER','ES','ET','FI','FJ','FK','FM','FO','FR','GA','GB','GD','GE','GF',
    'GG','GH','GI','GL','GM','GN','GP','GQ','GR','GS','GT','GU','GW','GY','HK','HM',
    'HN','HR','HT','HU','ID','IE','IL','IM','IN','IO','IQ','IR','IS','IT','JE','JM',
    'JO','JP','KE','KG','KH','KI','KM','KN','KP','KR','KW','KY','KZ','LA','LB','LC',
    'LI','LK','LR','LS','LT','LU','LV','LY','MA','MC','MD','ME','MF','MG','MH','MK',
    'ML','MM','MN','MO','MP','MQ','MR','MS','MT','MU','MV','MW','MX','MY','MZ','NA',
    'NC','NE','NF','NG','NI','NL','NO','NP','NR','NU','NZ','OM','PA','PE','PF','PG',
    'PH','PK','PL','PM','PN','PR','PS','PT','PW','PY','QA','RE','RO','RS','RU','RW',
    'SA','SB','SC','SD','SE','SG','SH','SI','SJ','SK','SL','SM','SN','SO','SR','SS',
    'ST','SV','SX','SY','SZ','TC','TD','TF','TG','TH','TJ','TK','TL','TM','TN','TO',
    'TR','TT','TV','TW','TZ','UA','UG','UM','US','UY','UZ','VA','VC','VE','VG','VI',
    'VN','VU','WF','WS','YE','YT','ZA','ZM','ZW'
  )),
  delivery_place text not null check (char_length(delivery_place) between 2 and 120),
  required_by date not null check (isfinite(required_by)),
  requirements text not null check (char_length(requirements) between 5 and 1000),
  response text check (char_length(response) between 5 and 1000),
  responded_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  check (buyer_id <> supplier_id),
  check ((response is null) = (responded_at is null))
);
create index harvest_enquiries_offer_idx on public.harvest_enquiries(offer_id);
create index harvest_enquiries_buyer_idx on public.harvest_enquiries(buyer_id,created_at desc);
create index harvest_enquiries_supplier_idx on public.harvest_enquiries(supplier_id,created_at desc);

alter table public.harvest_offers enable row level security;
alter table public.harvest_enquiries enable row level security;
revoke all on public.harvest_offers,public.harvest_enquiries from public,anon,authenticated;
grant select on public.harvest_offers,public.harvest_enquiries to authenticated;

create policy harvest_offer_organisation_read on public.harvest_offers for select to authenticated using (
  (select food_identity.verified_actor_email()) is not null and exists (
    select 1 from public.organisation_memberships as member where member.organisation_id = harvest_offers.organisation_id
  )
);
create policy harvest_enquiry_participants_read on public.harvest_enquiries for select to authenticated using (
  (select food_identity.verified_actor_email()) is not null and exists (
    select 1 from public.organisation_memberships as member where member.organisation_id in (buyer_id,supplier_id)
  )
);

create function food_identity.harvest_supplier_eligible(target_org uuid)
returns boolean language sql stable set search_path = ''
as $$
  select food_identity.supplier_is_eligible(target_org) and exists (
    select 1 from public.organisation_business_profiles where organisation_id=target_org and business_type='farmer_fpo'
  )
$$;
revoke all on function food_identity.harvest_supplier_eligible(uuid) from public,anon,authenticated;

create function food_identity.discover_harvest(crop_query text, target_offer uuid)
returns table (id uuid,crop text,grade text,collection_place text,available_from date,available_through date,
  estimated_kg numeric,indicative_inr_per_kg numeric,supplier_name text)
language sql stable security definer set search_path = ''
as $$
  select offer.id,offer.crop,offer.grade,offer.collection_place,offer.available_from,offer.available_through,
    offer.estimated_kg,offer.indicative_inr_per_kg,profile.legal_name
  from public.harvest_offers as offer
  join public.organisation_business_profiles as profile on profile.organisation_id=offer.organisation_id
  where offer.closed_at is null and offer.available_through >= (now() at time zone 'Asia/Kolkata')::date
    and (target_offer is null or offer.id=target_offer) and char_length(coalesce(crop_query,''))<=120
    and strpos(lower(offer.crop || ' ' || offer.collection_place || ' ' || profile.legal_name),lower(btrim(coalesce(crop_query,''))))>0
    and food_identity.harvest_supplier_eligible(offer.organisation_id)
  order by offer.available_from,offer.id limit 50
$$;

create function food_identity.publish_harvest(
  offer_key uuid,target_org uuid,crop_name text,crop_grade text,place text,starts date,ends date,
  quantity numeric,asking_price numeric
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare actor uuid;
begin
  perform 1 from public.organisations where id=target_org for update;
  actor := food_identity.require_team_role(target_org,array['owner','manager']);
  if offer_key is null or starts is null or ends is null or not isfinite(starts) or not isfinite(ends)
    or ends < greatest(starts,(now() at time zone 'Asia/Kolkata')::date)
    or quantity is null or quantity <= 0 or quantity >= 1000000000 or quantity <> round(quantity,3)
    or asking_price is null or asking_price <= 0 or asking_price >= 10000000000 or asking_price <> round(asking_price,2) then
    raise exception 'Check availability, weight and price' using errcode='22023';
  end if;
  if not food_identity.harvest_supplier_eligible(target_org) then
    raise exception 'Eligible farmer or FPO profile required' using errcode='55000';
  end if;
  insert into public.harvest_offers(id,organisation_id,crop,grade,collection_place,available_from,available_through,estimated_kg,indicative_inr_per_kg)
    values (offer_key,target_org,btrim(crop_name),btrim(crop_grade),btrim(place),starts,ends,quantity,asking_price)
    on conflict (id) do nothing;
  if found then
    insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values (target_org,actor,'harvest.offer_published');
  elsif not exists (select 1 from public.harvest_offers where id=offer_key and organisation_id=target_org
    and crop=btrim(crop_name) and grade=btrim(crop_grade) and collection_place=btrim(place)
    and available_from=starts and available_through=ends and estimated_kg=quantity and indicative_inr_per_kg=asking_price) then
    raise exception 'Offer key is already in use' using errcode='22023';
  end if;
  return offer_key;
end;
$$;

create function food_identity.close_harvest(target_offer uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare org uuid; actor uuid;
begin
  select organisation_id into org from public.harvest_offers where id=target_offer;
  perform 1 from public.organisations where id=org for update;
  actor := food_identity.require_team_role(org,array['owner','manager']);
  update public.harvest_offers set closed_at=now() where id=target_offer and closed_at is null;
  if found then
    insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values (org,actor,'harvest.offer_closed');
  end if;
end;
$$;

create function food_identity.request_harvest_enquiry(
  enquiry_key uuid,target_offer uuid,buyer uuid,quantity numeric,country text,place text,needed date,details text
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  offer public.harvest_offers%rowtype; actor uuid;
  destination text := upper(btrim(country));
begin
  select * into offer from public.harvest_offers where id=target_offer;
  perform food_identity.require_team_role(buyer,array['owner','manager']);
  perform 1 from public.organisations where id in (buyer,offer.organisation_id) order by id for update;
  actor := food_identity.require_team_role(buyer,array['owner','manager']);
  if enquiry_key is null or buyer=offer.organisation_id or quantity is null or quantity <= 0 or quantity <> round(quantity,3)
    or needed is null or not isfinite(needed) then raise exception 'Invalid enquiry details' using errcode='22023'; end if;
  if exists (select 1 from public.harvest_enquiries where id=enquiry_key and offer_id=target_offer and buyer_id=buyer
    and requested_kg=quantity and destination_country=destination and delivery_place=btrim(place)
    and required_by=needed and requirements=btrim(details)) then return enquiry_key; end if;

  select * into offer from public.harvest_offers where id=target_offer;
  if not found or offer.closed_at is not null or quantity > offer.estimated_kg
    or offer.available_through < (now() at time zone 'Asia/Kolkata')::date
    or needed < greatest(offer.available_from,(now() at time zone 'Asia/Kolkata')::date)
    or not food_identity.harvest_supplier_eligible(offer.organisation_id) then
    raise exception 'Offer is unavailable for this request' using errcode='55000';
  end if;
  insert into public.harvest_enquiries(id,offer_id,buyer_id,supplier_id,crop,requested_kg,destination_country,delivery_place,required_by,requirements)
    values (enquiry_key,target_offer,buyer,offer.organisation_id,offer.crop,quantity,destination,btrim(place),needed,btrim(details));
  insert into public.organisation_audit_events(organisation_id,actor_id,event_type)
    values (buyer,actor,case when destination='IN' then 'harvest.domestic_enquiry_opened' else 'harvest.export_enquiry_opened' end);
  return enquiry_key;
end;
$$;

create function food_identity.update_harvest_enquiry(target_enquiry uuid,operation text,reply text)
returns void language plpgsql security definer set search_path = ''
as $$
declare enquiry public.harvest_enquiries%rowtype; actor uuid; org uuid;
begin
  select * into enquiry from public.harvest_enquiries where id=target_enquiry;
  perform 1 from public.organisations where id in (enquiry.buyer_id,enquiry.supplier_id) order by id for update;
  select * into enquiry from public.harvest_enquiries where id=target_enquiry for update;
  if operation='close' then
    org := enquiry.buyer_id;
    actor := food_identity.require_team_role(org,array['owner','manager']);
    update public.harvest_enquiries set closed_at=now() where id=target_enquiry and closed_at is null;
  elsif operation='reply' then
    org := enquiry.supplier_id;
    actor := food_identity.require_team_role(org,array['owner','manager']);
    if not food_identity.harvest_supplier_eligible(org) then
      raise exception 'Supplier is no longer eligible' using errcode='55000';
    end if;
    if enquiry.response=btrim(reply) then return; end if;
    if enquiry.closed_at is not null or enquiry.responded_at is not null then
      raise exception 'Enquiry already answered or closed' using errcode='55000';
    end if;
    if reply is null or char_length(btrim(reply)) not between 5 and 1000 then raise exception 'Reply is required' using errcode='22023'; end if;
    update public.harvest_enquiries set response=btrim(reply),responded_at=now() where id=target_enquiry;
  else
    raise exception 'Unknown enquiry operation' using errcode='22023';
  end if;
  if found then
    insert into public.organisation_audit_events(organisation_id,actor_id,event_type)
      values (org,actor,'harvest.enquiry_' || operation);
  end if;
end;
$$;

create function public.discover_harvest(crop_query text, target_offer uuid default null)
returns table (id uuid,crop text,grade text,collection_place text,available_from date,available_through date,estimated_kg numeric,indicative_inr_per_kg numeric,supplier_name text) language sql stable set search_path = '' as $$ select * from food_identity.discover_harvest(crop_query,target_offer) $$;
revoke all on function public.discover_harvest(text,uuid),food_identity.discover_harvest(text,uuid) from public,anon,authenticated;
grant execute on function public.discover_harvest(text,uuid),food_identity.discover_harvest(text,uuid) to anon,authenticated;

create function public.publish_harvest(offer_key uuid,target_org uuid,crop_name text,crop_grade text,place text,starts date,ends date,quantity numeric,asking_price numeric)
returns uuid language sql set search_path = '' as $$ select food_identity.publish_harvest(offer_key,target_org,crop_name,crop_grade,place,starts,ends,quantity,asking_price) $$;
revoke all on function public.publish_harvest(uuid,uuid,text,text,text,date,date,numeric,numeric),food_identity.publish_harvest(uuid,uuid,text,text,text,date,date,numeric,numeric) from public,anon,authenticated;
grant execute on function public.publish_harvest(uuid,uuid,text,text,text,date,date,numeric,numeric),food_identity.publish_harvest(uuid,uuid,text,text,text,date,date,numeric,numeric) to authenticated;

create function public.close_harvest(target_offer uuid)
returns void language sql set search_path = '' as $$ select food_identity.close_harvest(target_offer) $$;
revoke all on function public.close_harvest(uuid),food_identity.close_harvest(uuid) from public,anon,authenticated;
grant execute on function public.close_harvest(uuid),food_identity.close_harvest(uuid) to authenticated;

create function public.request_harvest_enquiry(enquiry_key uuid,target_offer uuid,buyer uuid,quantity numeric,country text,place text,needed date,details text)
returns uuid language sql set search_path = '' as $$ select food_identity.request_harvest_enquiry(enquiry_key,target_offer,buyer,quantity,country,place,needed,details) $$;
revoke all on function public.request_harvest_enquiry(uuid,uuid,uuid,numeric,text,text,date,text),food_identity.request_harvest_enquiry(uuid,uuid,uuid,numeric,text,text,date,text) from public,anon,authenticated;
grant execute on function public.request_harvest_enquiry(uuid,uuid,uuid,numeric,text,text,date,text),food_identity.request_harvest_enquiry(uuid,uuid,uuid,numeric,text,text,date,text) to authenticated;

create function public.update_harvest_enquiry(target_enquiry uuid,operation text,reply text)
returns void language sql set search_path = '' as $$ select food_identity.update_harvest_enquiry(target_enquiry,operation,reply) $$;
revoke all on function public.update_harvest_enquiry(uuid,text,text),food_identity.update_harvest_enquiry(uuid,text,text) from public,anon,authenticated;
grant execute on function public.update_harvest_enquiry(uuid,text,text),food_identity.update_harvest_enquiry(uuid,text,text) to authenticated;
