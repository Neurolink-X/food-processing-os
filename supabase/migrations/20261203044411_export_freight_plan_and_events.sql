-- Record external freight arrangements, not carrier bookings or customs clearance.
create table public.export_freight_plans(
 enquiry_id uuid not null references public.export_quote_selections(enquiry_id),
 revision integer not null check(revision>0),
 transport_mode text not null check(transport_mode in('road','rail','sea','air','multimodal')),
 carrier text not null check(char_length(btrim(carrier)) between 2 and 150),
 booking_reference text not null check(char_length(btrim(booking_reference)) between 3 and 150),
 origin text not null check(char_length(btrim(origin)) between 3 and 200),
 destination text not null check(char_length(btrim(destination)) between 3 and 200),
 planned_departure date not null check(isfinite(planned_departure)),
 planned_arrival date not null check(isfinite(planned_arrival) and planned_arrival>=planned_departure),
 note text not null check(char_length(btrim(note)) between 5 and 1000),
 recorded_by uuid not null references auth.users(id),recorded_at timestamptz not null default now(),
 primary key(enquiry_id,revision)
);
create table public.export_freight_events(
 id uuid primary key,enquiry_id uuid not null,plan_revision integer not null,
 event_kind text not null check(event_kind in('departed','in_transit','customs_update','delay','arrived','exception')),
 observed_at timestamptz not null check(isfinite(observed_at)),
 location text not null check(char_length(btrim(location)) between 2 and 200),
 evidence text not null check(char_length(btrim(evidence)) between 3 and 150),
 note text not null check(char_length(btrim(note)) between 5 and 1000),
 recorded_by uuid not null references auth.users(id),recorded_at timestamptz not null default now(),
 foreign key(enquiry_id,plan_revision) references public.export_freight_plans(enquiry_id,revision)
);
create index export_freight_events_idx on public.export_freight_events(enquiry_id,observed_at desc,id);
alter table public.export_freight_plans enable row level security;
alter table public.export_freight_events enable row level security;
revoke all on public.export_freight_plans,public.export_freight_events from public,anon,authenticated;
grant select on public.export_freight_plans,public.export_freight_events to authenticated;
create policy export_freight_plan_party on public.export_freight_plans for select to authenticated using(exists(select 1 from public.harvest_enquiries e where e.id=enquiry_id));
create policy export_freight_event_party on public.export_freight_events for select to authenticated using(exists(select 1 from public.harvest_enquiries e where e.id=enquiry_id));
create function food_identity.save_export_freight(target uuid,expected_revision integer,mode text,carrier_name text,booking text,from_place text,to_place text,departure date,arrival date,details text)
returns integer language plpgsql security definer set search_path='' as $$
declare e public.harvest_enquiries%rowtype;p public.export_freight_plans%rowtype;actor uuid;latest integer;
begin
 select * into e from public.harvest_enquiries where id=target;
 actor:=food_identity.require_team_role(e.supplier_id,array['owner','manager']);
 perform 1 from public.harvest_enquiries where id=target for update;
 perform food_identity.require_team_role(e.supplier_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=e.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501';end if;
 if e.destination_country='IN' or not exists(select 1 from public.export_quote_selections where enquiry_id=target) then raise exception 'Selected export quote required' using errcode='55000';end if;
 if expected_revision is null or expected_revision<0 then raise exception 'Invalid revision' using errcode='22023';end if;
 select * into p from public.export_freight_plans where enquiry_id=target order by revision desc limit 1;
 latest:=coalesce(p.revision,0);
 if latest=expected_revision+1 and p.transport_mode=mode and p.carrier=btrim(carrier_name) and p.booking_reference=btrim(booking) and p.origin=btrim(from_place) and p.destination=btrim(to_place) and p.planned_departure=departure and p.planned_arrival=arrival and p.note=btrim(details) then return latest;end if;
 if latest<>expected_revision then raise exception 'Reload current freight plan' using errcode='55000';end if;
 if exists(select 1 from public.export_freight_events where enquiry_id=target and event_kind in('departed','arrived')) then raise exception 'Departed freight plan cannot be replaced' using errcode='55000';end if;
 insert into public.export_freight_plans(enquiry_id,revision,transport_mode,carrier,booking_reference,origin,destination,planned_departure,planned_arrival,note,recorded_by) values(target,latest+1,mode,btrim(carrier_name),btrim(booking),btrim(from_place),btrim(to_place),departure,arrival,btrim(details),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(e.supplier_id,actor,'export.freight_plan_saved');
 return latest+1;
end $$;
create function food_identity.record_export_freight_event(event_key uuid,target uuid,plan integer,kind text,observed timestamptz,place text,reference text,details text)
returns uuid language plpgsql security definer set search_path='' as $$
declare e public.harvest_enquiries%rowtype;old public.export_freight_events%rowtype;actor uuid;last_time timestamptz;departed boolean;arrived boolean;
begin
 select * into e from public.harvest_enquiries where id=target;
 actor:=food_identity.require_team_role(e.supplier_id,array['owner','manager']);
 perform 1 from public.harvest_enquiries where id=target for update;
 perform food_identity.require_team_role(e.supplier_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=e.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501';end if;
 if event_key is null or plan is null or observed is null or not isfinite(observed) or observed>now() or kind is null or kind not in('departed','in_transit','customs_update','delay','arrived','exception') then raise exception 'Invalid freight observation' using errcode='22023';end if;
 select * into old from public.export_freight_events where id=event_key;
 if found then
 if old.enquiry_id=target and old.plan_revision=plan and old.event_kind=kind and old.observed_at=observed and old.location=btrim(place) and old.evidence=btrim(reference) and old.note=btrim(details) then return event_key;end if;
 raise exception 'Event key unavailable' using errcode='22023';end if;
 if plan is distinct from (select max(revision) from public.export_freight_plans where enquiry_id=target) then raise exception 'Current freight plan required' using errcode='55000';end if;
 select max(observed_at),coalesce(bool_or(event_kind='departed'),false),coalesce(bool_or(event_kind='arrived'),false) into last_time,departed,arrived from public.export_freight_events where enquiry_id=target and plan_revision=plan;
 if arrived or (last_time is not null and observed<last_time) or (kind='departed' and departed) or (kind in('arrived','in_transit') and not departed) then raise exception 'Invalid freight event sequence' using errcode='55000';end if;
 insert into public.export_freight_events(id,enquiry_id,plan_revision,event_kind,observed_at,location,evidence,note,recorded_by) values(event_key,target,plan,kind,observed,btrim(place),btrim(reference),btrim(details),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(e.supplier_id,actor,'export.freight_event_recorded');
 return event_key;
end $$;
create function public.save_export_freight(target uuid,expected_revision integer,mode text,carrier_name text,booking text,from_place text,to_place text,departure date,arrival date,details text)
returns integer language sql set search_path='' as $$select food_identity.save_export_freight(target,expected_revision,mode,carrier_name,booking,from_place,to_place,departure,arrival,details)$$;
create function public.record_export_freight_event(event_key uuid,target uuid,plan integer,kind text,observed timestamptz,place text,reference text,details text)
returns uuid language sql set search_path='' as $$select food_identity.record_export_freight_event(event_key,target,plan,kind,observed,place,reference,details)$$;
revoke all on function public.save_export_freight(uuid,integer,text,text,text,text,text,date,date,text),food_identity.save_export_freight(uuid,integer,text,text,text,text,text,date,date,text),public.record_export_freight_event(uuid,uuid,integer,text,timestamptz,text,text,text),food_identity.record_export_freight_event(uuid,uuid,integer,text,timestamptz,text,text,text) from public,anon,authenticated;
grant execute on function public.save_export_freight(uuid,integer,text,text,text,text,text,date,date,text),food_identity.save_export_freight(uuid,integer,text,text,text,text,text,date,date,text),public.record_export_freight_event(uuid,uuid,integer,text,timestamptz,text,text,text),food_identity.record_export_freight_event(uuid,uuid,integer,text,timestamptz,text,text,text) to authenticated;
