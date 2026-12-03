-- Effective-dated commercial terms; no automatic charges or entitlement enforcement.
create table public.platform_fee_versions(
 id uuid primary key,kind text not null check(kind in('commission','subscription')),
 code text not null check(code ~ '^[a-z][a-z0-9_]{1,39}$'),
 effective_on date not null check(isfinite(effective_on)),
 amount numeric(12,2) not null check(amount>=0),
 note text not null check(char_length(btrim(note)) between 5 and 1000),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 unique(kind,code,effective_on),
 check(kind<>'commission' or amount<=100)
);
alter table public.platform_fee_versions enable row level security;
revoke all on public.platform_fee_versions from public,anon,authenticated;
grant select on public.platform_fee_versions to authenticated;
create policy fee_admin_read on public.platform_fee_versions for select to authenticated using((select food_identity.is_platform_admin()));
create table public.organisation_subscription_records(
 id uuid primary key,organisation_id uuid not null references public.organisations(id),
 plan_id uuid not null references public.platform_fee_versions(id),
 starts_on date not null check(isfinite(starts_on)),ends_on date not null check(isfinite(ends_on) and ends_on>=starts_on),
 external_reference text not null check(char_length(btrim(external_reference)) between 3 and 150),
 note text not null check(char_length(btrim(note)) between 5 and 1000),
 recorded_by uuid not null references auth.users(id),recorded_at timestamptz not null default now()
);
create index subscription_org_dates_idx on public.organisation_subscription_records(organisation_id,starts_on,ends_on);
alter table public.organisation_subscription_records enable row level security;
revoke all on public.organisation_subscription_records from public,anon,authenticated;
grant select on public.organisation_subscription_records to authenticated;
create policy subscription_admin_or_owner_read on public.organisation_subscription_records for select to authenticated using((select food_identity.is_platform_admin()) or ((select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=organisation_subscription_records.organisation_id and m.user_id=(select auth.uid()) and m.role='owner')));
create policy fee_subscriber_read on public.platform_fee_versions for select to authenticated using(exists(select 1 from public.organisation_subscription_records s where s.plan_id=platform_fee_versions.id));
create function food_identity.record_platform_fee(record_key uuid,fee_kind text,fee_code text,effective date,fee_amount numeric,details text)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.platform_fee_versions%rowtype;
begin
 if not food_identity.is_platform_admin() then raise exception 'Platform admin required' using errcode='42501';end if;
 if record_key is null or fee_amount is null or fee_amount<0 or fee_amount<>round(fee_amount,2) or effective is null or not isfinite(effective) then raise exception 'Invalid fee terms' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(record_key::text,0));
 select * into p from public.platform_fee_versions where id=record_key;
 if found then
 if p.kind=fee_kind and p.code=fee_code and p.effective_on=effective and p.amount=fee_amount and p.note=btrim(details) then return record_key;end if;
 raise exception 'Fee record key unavailable' using errcode='22023';end if;
 if effective<(now() at time zone 'Asia/Kolkata')::date then raise exception 'Retroactive fees prohibited' using errcode='22023';end if;
 insert into public.platform_fee_versions(id,kind,code,effective_on,amount,note,created_by) values(record_key,fee_kind,fee_code,effective,fee_amount,btrim(details),auth.uid());
 return record_key;
end $$;
create function food_identity.record_subscription_period(record_key uuid,org uuid,plan uuid,starts date,ends date,reference text,details text)
returns uuid language plpgsql security definer set search_path='' as $$
declare s public.organisation_subscription_records%rowtype;p public.platform_fee_versions%rowtype;
begin
 if not food_identity.is_platform_admin() then raise exception 'Platform admin required' using errcode='42501';end if;
 perform 1 from public.organisations where id=org for update;
 if not found then raise exception 'Organisation unavailable' using errcode='55000';end if;
 select * into s from public.organisation_subscription_records where id=record_key;
 if found then
 if s.organisation_id=org and s.plan_id=plan and s.starts_on=starts and s.ends_on=ends and s.external_reference=btrim(reference) and s.note=btrim(details) then return record_key;end if;
 raise exception 'Subscription key unavailable' using errcode='22023';end if;
 select * into p from public.platform_fee_versions where id=plan and kind='subscription';
 if not found or record_key is null or starts is null or ends is null or not isfinite(starts) or not isfinite(ends) or ends<starts or starts<p.effective_on or exists(select 1 from public.platform_fee_versions f where f.kind='subscription' and f.code=p.code and f.effective_on>p.effective_on and f.effective_on<=starts) then raise exception 'Current plan and valid period required' using errcode='22023';end if;
 if exists(select 1 from public.organisation_subscription_records where organisation_id=org and starts_on<=ends and ends_on>=starts) then raise exception 'Subscription period overlaps' using errcode='55000';end if;
 insert into public.organisation_subscription_records(id,organisation_id,plan_id,starts_on,ends_on,external_reference,note,recorded_by) values(record_key,org,plan,starts,ends,btrim(reference),btrim(details),auth.uid());
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,auth.uid(),'subscription.period_recorded');
 return record_key;
end $$;
create function public.record_platform_fee(record_key uuid,fee_kind text,fee_code text,effective date,fee_amount numeric,details text) returns uuid language sql set search_path='' as $$select food_identity.record_platform_fee(record_key,fee_kind,fee_code,effective,fee_amount,details)$$;
create function public.record_subscription_period(record_key uuid,org uuid,plan uuid,starts date,ends date,reference text,details text) returns uuid language sql set search_path='' as $$select food_identity.record_subscription_period(record_key,org,plan,starts,ends,reference,details)$$;
revoke all on function public.record_platform_fee(uuid,text,text,date,numeric,text),food_identity.record_platform_fee(uuid,text,text,date,numeric,text),public.record_subscription_period(uuid,uuid,uuid,date,date,text,text),food_identity.record_subscription_period(uuid,uuid,uuid,date,date,text,text) from public,anon,authenticated;
grant execute on function public.record_platform_fee(uuid,text,text,date,numeric,text),food_identity.record_platform_fee(uuid,text,text,date,numeric,text),public.record_subscription_period(uuid,uuid,uuid,date,date,text,text),food_identity.record_subscription_period(uuid,uuid,uuid,date,date,text,text) to authenticated;
