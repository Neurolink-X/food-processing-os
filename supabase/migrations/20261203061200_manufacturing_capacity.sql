-- Equipment registry and daily planned output capacity. No machine telemetry is implied.
create table public.manufacturing_machines(
 id uuid primary key,organisation_id uuid not null references public.organisations(id),
 code text not null check(code~'^[A-Z0-9][A-Z0-9_-]{1,49}$'),
 name text not null check(char_length(btrim(name)) between 2 and 120),
 daily_output_kg numeric(12,3) not null check(daily_output_kg>0),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 unique(organisation_id,code)
);
create table public.manufacturing_machine_maintenance(
 id uuid primary key,machine_id uuid not null references public.manufacturing_machines(id),
 starts_on date not null check(isfinite(starts_on)),ends_on date not null check(isfinite(ends_on)),
 kind text not null check(kind in('preventive','repair','calibration','sanitation')),
 note text not null check(char_length(btrim(note)) between 5 and 500),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 completed_at timestamptz,completed_by uuid references auth.users(id),evidence text,
 check(ends_on>=starts_on and ends_on-starts_on<=365),
 check((completed_at is null and completed_by is null and evidence is null) or (completed_at is not null and completed_by is not null and evidence is not null and char_length(btrim(evidence)) between 5 and 500))
);
create table public.manufacturing_machine_bookings(
 project_id uuid primary key references public.manufacturing_schedules(project_id),
 machine_id uuid not null references public.manufacturing_machines(id),
 planned_on date not null check(isfinite(planned_on)),output_kg numeric(12,3) not null check(output_kg>0),
 assigned_by uuid not null references auth.users(id),assigned_at timestamptz not null default now()
);
create index machine_booking_day on public.manufacturing_machine_bookings(machine_id,planned_on);
create index machine_maintenance_day on public.manufacturing_machine_maintenance(machine_id,starts_on,ends_on);
alter table public.manufacturing_machines enable row level security;
alter table public.manufacturing_machine_maintenance enable row level security;
alter table public.manufacturing_machine_bookings enable row level security;
revoke all on public.manufacturing_machines,public.manufacturing_machine_maintenance,public.manufacturing_machine_bookings from public,anon,authenticated;
grant select on public.manufacturing_machines,public.manufacturing_machine_maintenance,public.manufacturing_machine_bookings to authenticated;
create policy machine_editor_read on public.manufacturing_machines for select to authenticated using(
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=manufacturing_machines.organisation_id and m.user_id=(select auth.uid()) and m.role in('owner','manager')));
create policy maintenance_editor_read on public.manufacturing_machine_maintenance for select to authenticated using(exists(select 1 from public.manufacturing_machines m where m.id=machine_id));
create policy booking_editor_read on public.manufacturing_machine_bookings for select to authenticated using(exists(select 1 from public.manufacturing_machines m where m.id=machine_id));

create function food_identity.register_manufacturing_machine(target_org uuid,machine_key uuid,machine_code text,machine_name text,capacity numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid;existing public.manufacturing_machines%rowtype;
begin
 actor:=food_identity.require_team_role(target_org,array['owner']);
 perform 1 from public.organisations where id=target_org for update;
 perform food_identity.require_team_role(target_org,array['owner']);
 if not exists(select 1 from public.organisation_business_profiles where organisation_id=target_org and business_type='manufacturer') then raise exception 'Manufacturer profile required' using errcode='55000';end if;
 if machine_key is null or machine_code is null or upper(btrim(machine_code))!~'^[A-Z0-9][A-Z0-9_-]{1,49}$' or machine_name is null or char_length(btrim(machine_name)) not between 2 and 120 or capacity is null or capacity<=0 or capacity>=1e9 or capacity<>round(capacity,3) then raise exception 'Invalid equipment details' using errcode='22023';end if;
 select * into existing from public.manufacturing_machines where id=machine_key;
 if found then
 if existing.organisation_id=target_org and existing.code=upper(btrim(machine_code)) and existing.name=btrim(machine_name) and existing.daily_output_kg=capacity then return machine_key;end if;
 raise exception 'Equipment key unavailable' using errcode='22023';end if;
 insert into public.manufacturing_machines(id,organisation_id,code,name,daily_output_kg,created_by) values(machine_key,target_org,upper(btrim(machine_code)),btrim(machine_name),capacity,actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(target_org,actor,'manufacturing.machine_registered');
 return machine_key;
end $$;

create function food_identity.plan_machine_maintenance(machine_key uuid,maintenance_key uuid,start_day date,end_day date,maintenance_kind text,details text)
returns uuid language plpgsql security definer set search_path='' as $$
declare m public.manufacturing_machines%rowtype;prior public.manufacturing_machine_maintenance%rowtype;actor uuid;today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 select * into m from public.manufacturing_machines where id=machine_key;
 actor:=food_identity.require_team_role(m.organisation_id,array['owner','manager']);
 perform 1 from public.organisations where id=m.organisation_id for update;
 perform food_identity.require_team_role(m.organisation_id,array['owner','manager']);
 if maintenance_key is null or start_day is null or end_day is null or not isfinite(start_day) or not isfinite(end_day) or end_day<start_day or end_day-start_day>365 or maintenance_kind is null or maintenance_kind not in('preventive','repair','calibration','sanitation') or details is null or char_length(btrim(details)) not between 5 and 500 then raise exception 'Invalid maintenance details' using errcode='22023';end if;
 select * into prior from public.manufacturing_machine_maintenance where id=maintenance_key;
 if found then
 if prior.machine_id=machine_key and prior.starts_on=start_day and prior.ends_on=end_day and prior.kind=maintenance_kind and prior.note=btrim(details) then return maintenance_key;end if;
 raise exception 'Maintenance key unavailable' using errcode='22023';end if;
 if start_day<today or start_day>today+365 then raise exception 'Invalid maintenance start date' using errcode='22023';end if;
 if exists(select 1 from public.manufacturing_machine_bookings b where b.machine_id=machine_key and b.planned_on between start_day and end_day)
 or exists(select 1 from public.manufacturing_machine_maintenance x where x.machine_id=machine_key and x.starts_on<=end_day and x.ends_on>=start_day) then raise exception 'Maintenance conflicts with capacity booking or existing maintenance' using errcode='55000';end if;
 insert into public.manufacturing_machine_maintenance(id,machine_id,starts_on,ends_on,kind,note,created_by) values(maintenance_key,machine_key,start_day,end_day,maintenance_kind,btrim(details),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(m.organisation_id,actor,'manufacturing.maintenance_planned');
 return maintenance_key;
end $$;
create function food_identity.complete_machine_maintenance(maintenance_key uuid,completion_evidence text)
returns void language plpgsql security definer set search_path='' as $$
declare x public.manufacturing_machine_maintenance%rowtype;org uuid;actor uuid;
begin
 select * into x from public.manufacturing_machine_maintenance where id=maintenance_key;
 select organisation_id into org from public.manufacturing_machines where id=x.machine_id;
 actor:=food_identity.require_team_role(org,array['owner','manager']);
 perform 1 from public.organisations where id=org for update;
 perform food_identity.require_team_role(org,array['owner','manager']);
 select * into x from public.manufacturing_machine_maintenance where id=maintenance_key for update;
 if completion_evidence is null or char_length(btrim(completion_evidence)) not between 5 and 500 then raise exception 'Maintenance completion evidence required' using errcode='22023';end if;
 if x.completed_at is not null then
 if x.evidence=btrim(completion_evidence) then return;end if;
 raise exception 'Maintenance already completed' using errcode='55000';end if;
 if x.starts_on>(now() at time zone 'Asia/Kolkata')::date then raise exception 'Maintenance has not started' using errcode='55000';end if;
 update public.manufacturing_machine_maintenance set completed_at=now(),completed_by=actor,evidence=btrim(completion_evidence) where id=maintenance_key;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'manufacturing.maintenance_completed');
end $$;

create function food_identity.assign_manufacturing_machine(target uuid,machine_key uuid,production_day date)
returns void language plpgsql security definer set search_path='' as $$
declare p public.manufacturing_projects%rowtype;s public.manufacturing_schedules%rowtype;m public.manufacturing_machines%rowtype;actor uuid;required_kg numeric;booked numeric;today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 select * into p from public.manufacturing_projects where id=target;
 actor:=food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 perform 1 from public.organisations where id=p.manufacturer_id for update;
 perform food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent manufacturer required' using errcode='42501';end if;
 select * into s from public.manufacturing_schedules where project_id=target for update;
 select * into m from public.manufacturing_machines where id=machine_key and organisation_id=p.manufacturer_id;
 if s.project_id is null or s.completed_at is not null or m.id is null or p.status<>'selected' or not food_identity.supplier_is_eligible(p.manufacturer_id) then raise exception 'Open schedule and owned machine required' using errcode='55000';end if;
 if production_day is null or not isfinite(production_day) or production_day<today or production_day>p.needed_by then raise exception 'Invalid production date' using errcode='22023';end if;
 if exists(select 1 from public.manufacturing_machine_maintenance x where x.machine_id=m.id and x.starts_on<=production_day and (x.ends_on>=production_day or x.completed_at is null)) then raise exception 'Machine maintenance unavailable' using errcode='55000';end if;
 select expected_output_kg into required_kg from public.manufacturing_bom_versions where project_id=target and revision=s.bom_revision;
 select coalesce(sum(output_kg),0) into booked from public.manufacturing_machine_bookings where machine_id=m.id and planned_on=production_day and project_id<>target;
 if required_kg is null or booked+required_kg>m.daily_output_kg then raise exception 'Daily output capacity exceeded' using errcode='55000';end if;
 if exists(select 1 from public.manufacturing_machine_bookings where project_id=target and machine_id=m.id and planned_on=production_day and output_kg=required_kg) then return;end if;
 insert into public.manufacturing_machine_bookings(project_id,machine_id,planned_on,output_kg,assigned_by) values(target,m.id,production_day,required_kg,actor)
 on conflict(project_id) do update set machine_id=excluded.machine_id,planned_on=excluded.planned_on,output_kg=excluded.output_kg,assigned_by=excluded.assigned_by,assigned_at=now();
 update public.manufacturing_schedules set planned_date=production_day where project_id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.manufacturer_id,actor,'manufacturing.capacity_assigned');
end $$;
-- Existing unassigned schedules retain compatibility. Assigned runs must use their recorded day.
create function food_identity.guard_machine_run_completion()
returns trigger language plpgsql security definer set search_path='' as $$
declare b public.manufacturing_machine_bookings%rowtype;today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 if old.completed_at is null and new.completed_at is not null then
 select * into b from public.manufacturing_machine_bookings where project_id=new.project_id;
 if found and (b.planned_on<>today or exists(select 1 from public.manufacturing_machine_maintenance x where x.machine_id=b.machine_id and x.starts_on<=today and (x.ends_on>=today or x.completed_at is null))) then raise exception 'Assigned production date or machine availability changed; reschedule before completion' using errcode='55000';end if;
 end if;
 return new;
end $$;
revoke all on function food_identity.guard_machine_run_completion() from public,anon,authenticated;
create trigger machine_run_completion_gate before update of completed_at on public.manufacturing_schedules for each row execute function food_identity.guard_machine_run_completion();

create function public.register_manufacturing_machine(target_org uuid,machine_key uuid,machine_code text,machine_name text,capacity numeric) returns uuid language sql set search_path='' as $$select food_identity.register_manufacturing_machine(target_org,machine_key,machine_code,machine_name,capacity)$$;
create function public.plan_machine_maintenance(machine_key uuid,maintenance_key uuid,start_day date,end_day date,maintenance_kind text,details text) returns uuid language sql set search_path='' as $$select food_identity.plan_machine_maintenance(machine_key,maintenance_key,start_day,end_day,maintenance_kind,details)$$;
create function public.complete_machine_maintenance(maintenance_key uuid,completion_evidence text) returns void language sql set search_path='' as $$select food_identity.complete_machine_maintenance(maintenance_key,completion_evidence)$$;
create function public.assign_manufacturing_machine(target uuid,machine_key uuid,production_day date) returns void language sql set search_path='' as $$select food_identity.assign_manufacturing_machine(target,machine_key,production_day)$$;
revoke all on function public.register_manufacturing_machine(uuid,uuid,text,text,numeric),food_identity.register_manufacturing_machine(uuid,uuid,text,text,numeric),public.plan_machine_maintenance(uuid,uuid,date,date,text,text),food_identity.plan_machine_maintenance(uuid,uuid,date,date,text,text),public.complete_machine_maintenance(uuid,text),food_identity.complete_machine_maintenance(uuid,text),public.assign_manufacturing_machine(uuid,uuid,date),food_identity.assign_manufacturing_machine(uuid,uuid,date) from public,anon,authenticated;
grant execute on function public.register_manufacturing_machine(uuid,uuid,text,text,numeric),food_identity.register_manufacturing_machine(uuid,uuid,text,text,numeric),public.plan_machine_maintenance(uuid,uuid,date,date,text,text),food_identity.plan_machine_maintenance(uuid,uuid,date,date,text,text),public.complete_machine_maintenance(uuid,text),food_identity.complete_machine_maintenance(uuid,text),public.assign_manufacturing_machine(uuid,uuid,date),food_identity.assign_manufacturing_machine(uuid,uuid,date) to authenticated;
