-- Recurring procurement schedules create fresh RFQs, never automatic orders or debits.
create table public.ingredient_procurement_schedules(
 id uuid primary key,buyer_id uuid not null references public.organisations(id),
 source_order_id uuid not null references public.ingredient_purchase_orders(id),
 listing_id uuid not null references public.ingredient_listings(id),
 quantity_kg numeric(12,3) not null check(quantity_kg>0),
 delivery_city text not null check(char_length(delivery_city) between 2 and 80),
 requirements text not null check(char_length(requirements) between 5 and 1000),
 interval_days integer not null check(interval_days between 7 and 180),
 lead_days integer not null check(lead_days between 1 and 90),
 next_on date not null check(isfinite(next_on)),
 enabled boolean not null default true,
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now()
);
create index ingredient_schedule_buyer_idx on public.ingredient_procurement_schedules(buyer_id,next_on,id);
create index ingredient_schedule_due_idx on public.ingredient_procurement_schedules(next_on,id) where enabled;
create table public.ingredient_procurement_occurrences(
 schedule_id uuid not null references public.ingredient_procurement_schedules(id),
 scheduled_on date not null,rfq_id uuid not null unique references public.ingredient_rfqs(id),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 primary key(schedule_id,scheduled_on)
);
alter table public.ingredient_procurement_schedules enable row level security;
alter table public.ingredient_procurement_occurrences enable row level security;
revoke all on public.ingredient_procurement_schedules,public.ingredient_procurement_occurrences from public,anon,authenticated;
grant select on public.ingredient_procurement_schedules,public.ingredient_procurement_occurrences to authenticated;
create policy schedule_buyer_read on public.ingredient_procurement_schedules for select to authenticated using(
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=buyer_id and m.user_id=(select auth.uid()) and m.role in('owner','manager')));
create policy occurrence_buyer_read on public.ingredient_procurement_occurrences for select to authenticated using(
 exists(select 1 from public.ingredient_procurement_schedules s where s.id=schedule_id));
create function food_identity.create_procurement_schedule(schedule_key uuid,source_order uuid,quantity numeric,frequency integer,lead_time integer,first_on date)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;r public.ingredient_rfqs%rowtype;s public.ingredient_procurement_schedules%rowtype;actor uuid;today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 select * into p from public.ingredient_purchase_orders where id=source_order;
 actor:=food_identity.require_team_role(p.buyer_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.supplier_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501';end if;
 if schedule_key is null or quantity is null or quantity<=0 or quantity>=1e9 or quantity<>round(quantity,3) or frequency is null or frequency not between 7 and 180 or lead_time is null or lead_time not between 1 and 90 or first_on is null or not isfinite(first_on) or first_on<today or first_on>today+365 then raise exception 'Invalid recurring schedule' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('procurement-schedule:'||schedule_key::text,0));
 select * into s from public.ingredient_procurement_schedules where id=schedule_key;
 if found then
 if s.buyer_id=p.buyer_id and s.source_order_id=source_order and s.quantity_kg=quantity and s.interval_days=frequency and s.lead_days=lead_time and not exists(select 1 from public.ingredient_procurement_occurrences where schedule_id=schedule_key) and s.next_on=first_on then return schedule_key;end if;
 raise exception 'Schedule key already used' using errcode='22023';end if;
 select * into r from public.ingredient_rfqs where id=p.rfq_id;
 if not exists(select 1 from public.ingredient_listings l where l.id=r.listing_id and l.organisation_id=p.supplier_id and l.published and quantity>=l.minimum_kg and food_identity.supplier_is_eligible(l.organisation_id)) then raise exception 'Eligible supplier and MOQ required' using errcode='55000';end if;
 insert into public.ingredient_procurement_schedules(id,buyer_id,source_order_id,listing_id,quantity_kg,delivery_city,requirements,interval_days,lead_days,next_on,created_by)
 values(schedule_key,p.buyer_id,p.id,r.listing_id,quantity,p.delivery_city,p.requirements,frequency,lead_time,first_on,actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,'procurement.schedule_created');
 return schedule_key;
end $$;
create function food_identity.set_procurement_schedule_enabled(schedule_key uuid,active boolean)
returns void language plpgsql security definer set search_path='' as $$
declare s public.ingredient_procurement_schedules%rowtype;actor uuid;
begin
 select * into s from public.ingredient_procurement_schedules where id=schedule_key for update;
 actor:=food_identity.require_team_role(s.buyer_id,array['owner']);
 if active is null then raise exception 'Schedule state required' using errcode='22023';end if;
 if s.enabled=active then return;end if;
 update public.ingredient_procurement_schedules set enabled=active where id=schedule_key;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(s.buyer_id,actor,case when active then 'procurement.schedule_resumed' else 'procurement.schedule_paused' end);
end $$;
create function food_identity.run_procurement_schedule(schedule_key uuid,due_on date)
returns uuid language plpgsql security definer set search_path='' as $$
declare s public.ingredient_procurement_schedules%rowtype;actor uuid;new_rfq uuid;today date:=(now() at time zone 'Asia/Kolkata')::date;next_date date;
begin
 select * into s from public.ingredient_procurement_schedules where id=schedule_key for update;
 actor:=food_identity.require_team_role(s.buyer_id,array['owner','manager']);
 if exists(select 1 from public.ingredient_listings l join public.organisation_memberships m on m.organisation_id=l.organisation_id where l.id=s.listing_id and m.user_id=actor) then raise exception 'Independent buyer required' using errcode='42501';end if;
 select rfq_id into new_rfq from public.ingredient_procurement_occurrences where schedule_id=schedule_key and scheduled_on=due_on;
 if found then return new_rfq;end if;
 if due_on is null or due_on<>s.next_on or due_on>today or not s.enabled then raise exception 'Schedule is paused, not due or changed' using errcode='55000';end if;
 -- One fresh RFQ even after long pause. Skip missed cycles rather than flood suppliers.
 new_rfq:=food_identity.request_ingredient_quotes(gen_random_uuid(),s.buyer_id,array[s.listing_id],s.quantity_kg,s.delivery_city,today+s.lead_days,s.requirements);
 insert into public.ingredient_procurement_occurrences(schedule_id,scheduled_on,rfq_id,created_by) values(schedule_key,due_on,new_rfq,actor);
 next_date:=due_on+(((today-due_on)/s.interval_days)+1)*s.interval_days;
 update public.ingredient_procurement_schedules set next_on=next_date where id=schedule_key;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(s.buyer_id,actor,'procurement.scheduled_rfq_created');
 return new_rfq;
end $$;
create function public.create_procurement_schedule(schedule_key uuid,source_order uuid,quantity numeric,frequency integer,lead_time integer,first_on date) returns uuid language sql set search_path='' as $$select food_identity.create_procurement_schedule(schedule_key,source_order,quantity,frequency,lead_time,first_on)$$;
create function public.set_procurement_schedule_enabled(schedule_key uuid,active boolean) returns void language sql set search_path='' as $$select food_identity.set_procurement_schedule_enabled(schedule_key,active)$$;
create function public.run_procurement_schedule(schedule_key uuid,due_on date) returns uuid language sql set search_path='' as $$select food_identity.run_procurement_schedule(schedule_key,due_on)$$;
revoke all on function public.create_procurement_schedule(uuid,uuid,numeric,integer,integer,date),food_identity.create_procurement_schedule(uuid,uuid,numeric,integer,integer,date),public.set_procurement_schedule_enabled(uuid,boolean),food_identity.set_procurement_schedule_enabled(uuid,boolean),public.run_procurement_schedule(uuid,date),food_identity.run_procurement_schedule(uuid,date) from public,anon,authenticated;
grant execute on function public.create_procurement_schedule(uuid,uuid,numeric,integer,integer,date),food_identity.create_procurement_schedule(uuid,uuid,numeric,integer,integer,date),public.set_procurement_schedule_enabled(uuid,boolean),food_identity.set_procurement_schedule_enabled(uuid,boolean),public.run_procurement_schedule(uuid,date),food_identity.run_procurement_schedule(uuid,date) to authenticated;
