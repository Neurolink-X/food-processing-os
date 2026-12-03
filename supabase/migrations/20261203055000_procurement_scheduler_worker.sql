-- Explicit buyer consent for an optional privileged database scheduler.
alter table public.ingredient_procurement_schedules
 add column automatic_actor uuid references auth.users(id),
 add column last_automatic_attempt timestamptz,
 add column last_automatic_error text check(last_automatic_error is null or last_automatic_error ~ '^[0-9A-Z]{5}$');
create index ingredient_schedule_auto_due_idx on public.ingredient_procurement_schedules(next_on,id) where enabled and automatic_actor is not null;
create function food_identity.set_procurement_schedule_automatic(schedule_key uuid,automatic boolean)
returns void language plpgsql security definer set search_path='' as $$
declare s public.ingredient_procurement_schedules%rowtype;actor uuid;
begin
 select * into s from public.ingredient_procurement_schedules where id=schedule_key for update;
 actor:=food_identity.require_team_role(s.buyer_id,array['owner']);
 if automatic is null then raise exception 'Automatic consent required' using errcode='22023';end if;
 if exists(select 1 from public.ingredient_listings l join public.organisation_memberships m on m.organisation_id=l.organisation_id where l.id=s.listing_id and m.user_id=actor) then raise exception 'Independent buyer required' using errcode='42501';end if;
 update public.ingredient_procurement_schedules set automatic_actor=case when automatic then actor else null end,last_automatic_attempt=null,last_automatic_error=null where id=schedule_key;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(s.buyer_id,actor,case when automatic then 'procurement.schedule_automatic_enabled' else 'procurement.schedule_automatic_disabled' end);
end $$;
create function public.set_procurement_schedule_automatic(schedule_key uuid,automatic boolean)
returns void language sql set search_path='' as $$select food_identity.set_procurement_schedule_automatic(schedule_key,automatic)$$;
revoke all on function public.set_procurement_schedule_automatic(uuid,boolean),food_identity.set_procurement_schedule_automatic(uuid,boolean) from public,anon,authenticated;
grant execute on function public.set_procurement_schedule_automatic(uuid,boolean),food_identity.set_procurement_schedule_automatic(uuid,boolean) to authenticated;

-- Internal execution is not a public RPC and never sets or forges JWT claims.
-- The explicit actor is the owner's persisted opt-in, revalidated at execution.
create function food_identity.execute_procurement_occurrence(schedule_key uuid,due_on date,actor uuid,automatic boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare s public.ingredient_procurement_schedules%rowtype;l public.ingredient_listings%rowtype;rfq uuid;group_key uuid;today date:=(now() at time zone 'Asia/Kolkata')::date;next_date date;name text;
begin
 select * into s from public.ingredient_procurement_schedules where id=schedule_key for update;
 if not found or actor is null then raise exception 'Schedule unavailable' using errcode='42501';end if;
 select * into l from public.ingredient_listings where id=s.listing_id;
 perform 1 from public.organisations where id in(s.buyer_id,l.organisation_id) order by id for update;
 select * into l from public.ingredient_listings where id=s.listing_id;
 if not exists(select 1 from auth.users u join public.organisation_memberships m on m.user_id=u.id where u.id=actor and u.email_confirmed_at is not null and u.email is not null and (u.banned_until is null or u.banned_until<=now()) and m.organisation_id=s.buyer_id and (m.role='owner' or (not automatic and m.role='manager')))
 or exists(select 1 from public.organisation_memberships m where m.organisation_id=l.organisation_id and m.user_id=actor)
 or (automatic and s.automatic_actor is distinct from actor) then raise exception 'Independent current buyer authorization required' using errcode='42501';end if;
 select rfq_id into rfq from public.ingredient_procurement_occurrences where schedule_id=schedule_key and scheduled_on=due_on;
 if found then return rfq;end if;
 if due_on is null or due_on<>s.next_on or due_on>today or not s.enabled then raise exception 'Schedule is paused, not due or changed' using errcode='55000';end if;
 if l.id is null or l.organisation_id=s.buyer_id or not l.published or not food_identity.supplier_is_eligible(l.organisation_id) or s.quantity_kg<l.minimum_kg then raise exception 'Eligible published supplier and MOQ required' using errcode='55000';end if;
 select legal_name into name from public.organisation_business_profiles where organisation_id=l.organisation_id;
 if name is null then raise exception 'Supplier profile unavailable' using errcode='55000';end if;
 group_key:=gen_random_uuid();
 insert into public.ingredient_rfq_groups(id,buyer_id) values(group_key,s.buyer_id);
 -- Existing ingredient RFQ mode trigger enforces currently enabled commercial capability.
 insert into public.ingredient_rfqs(buyer_id,supplier_id,listing_id,ingredient_name,quantity_kg,delivery_city,needed_by,requirements,group_id,supplier_name)
 values(s.buyer_id,l.organisation_id,l.id,l.name,s.quantity_kg,s.delivery_city,today+s.lead_days,s.requirements,group_key,name) returning id into rfq;
 insert into public.ingredient_procurement_occurrences(schedule_id,scheduled_on,rfq_id,created_by) values(schedule_key,due_on,rfq,actor);
 next_date:=due_on+(((today-due_on)/s.interval_days)+1)*s.interval_days;
 update public.ingredient_procurement_schedules set next_on=next_date,last_automatic_error=null where id=schedule_key;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(s.buyer_id,actor,case when automatic then 'procurement.automatic_rfq_created' else 'procurement.scheduled_rfq_created' end);
 return rfq;
end $$;
revoke all on function food_identity.execute_procurement_occurrence(uuid,date,uuid,boolean) from public,anon,authenticated;
create or replace function food_identity.run_procurement_schedule(schedule_key uuid,due_on date)
returns uuid language plpgsql security definer set search_path='' as $$
declare buyer uuid;actor uuid;
begin
 select buyer_id into buyer from public.ingredient_procurement_schedules where id=schedule_key;
 actor:=food_identity.require_team_role(buyer,array['owner','manager']);
 return food_identity.execute_procurement_occurrence(schedule_key,due_on,actor,false);
end $$;

-- Only the migration owner / authorised database job role may call this.
-- A failed individual job rolls back that occurrence and does not block other buyers.
create function food_identity.run_due_procurement_schedules(batch_limit integer default 20)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare s record;successful integer:=0;failed integer:=0;code text;today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 if batch_limit is null or batch_limit not between 1 and 50 then raise exception 'Invalid batch size' using errcode='22023';end if;
 for s in select id,next_on,automatic_actor from public.ingredient_procurement_schedules
 where enabled and automatic_actor is not null and next_on<=today and (last_automatic_attempt is null or last_automatic_attempt<now()-interval '1 hour')
 order by next_on,id limit batch_limit for update skip locked
 loop
  update public.ingredient_procurement_schedules set last_automatic_attempt=now() where id=s.id;
  begin
   perform food_identity.execute_procurement_occurrence(s.id,s.next_on,s.automatic_actor,true);
   successful:=successful+1;
  exception when sqlstate '42501' or sqlstate '55000' or sqlstate '22023' or integrity_constraint_violation then
   get stacked diagnostics code=returned_sqlstate;
   update public.ingredient_procurement_schedules set last_automatic_error=code where id=s.id;
   failed:=failed+1;
  end;
 end loop;
 return jsonb_build_object('generated',successful,'blocked',failed);
end $$;
revoke all on function food_identity.run_due_procurement_schedules(integer) from public,anon,authenticated;
