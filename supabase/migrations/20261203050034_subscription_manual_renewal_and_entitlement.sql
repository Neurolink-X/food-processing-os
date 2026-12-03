-- Manual renewal and one narrowly scoped premium entitlement. No gateway or automatic charging.
create table public.subscription_renewal_requests(
 id uuid primary key,organisation_id uuid not null references public.organisations(id),
 prior_period uuid not null references public.organisation_subscription_records(id),
 plan_id uuid not null references public.platform_fee_versions(id),
 starts_on date not null check(isfinite(starts_on)),ends_on date not null check(isfinite(ends_on) and ends_on>=starts_on),
 amount_inr numeric(12,2) not null check(amount_inr>=0),
 transfer_reference text not null check(char_length(btrim(transfer_reference)) between 6 and 150),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 status text not null default 'pending' check(status in('pending','approved','rejected')),
 decided_by uuid references auth.users(id),decided_at timestamptz,decision_note text check(char_length(btrim(decision_note)) between 5 and 1000),
 check((status='pending' and decided_by is null and decided_at is null and decision_note is null) or (status<>'pending' and decided_by is not null and decided_at is not null and decision_note is not null))
);
create unique index renewal_pending_org_idx on public.subscription_renewal_requests(organisation_id) where status='pending';
create unique index renewal_confirmed_reference_idx on public.subscription_renewal_requests(upper(transfer_reference)) where status='approved';
create index renewal_org_history_idx on public.subscription_renewal_requests(organisation_id,created_at desc);
alter table public.subscription_renewal_requests enable row level security;
revoke all on public.subscription_renewal_requests from public,anon,authenticated;
grant select on public.subscription_renewal_requests to authenticated;
create policy renewal_admin_owner_read on public.subscription_renewal_requests for select to authenticated using((select food_identity.is_platform_admin()) or ((select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=subscription_renewal_requests.organisation_id and m.user_id=(select auth.uid()) and m.role='owner')));
create function food_identity.subscription_renewal_offer(org uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.organisation_subscription_records%rowtype;old_plan public.platform_fee_versions%rowtype;plan public.platform_fee_versions%rowtype;today date:=(now() at time zone 'Asia/Kolkata')::date;s date;duration integer;
begin
 perform food_identity.require_team_role(org,array['owner']);
 select * into p from public.organisation_subscription_records where organisation_id=org order by ends_on desc,id limit 1;
 if not found then return null;end if;
 duration:=p.ends_on-p.starts_on+1;
 if duration not between 1 and 366 or p.starts_on>today then return null;end if;
 s:=greatest(today,p.ends_on+1);
 if s>today+60 then return null;end if;
 select * into old_plan from public.platform_fee_versions where id=p.plan_id and kind='subscription';
 select * into plan from public.platform_fee_versions where kind='subscription' and code=old_plan.code and effective_on<=s order by effective_on desc limit 1;
 if not found then return null;end if;
 return jsonb_build_object('prior_period',p.id,'plan_id',plan.id,'code',plan.code,'starts_on',s,'ends_on',s+duration-1,'amount_inr',plan.amount::text);
end $$;
create function food_identity.request_subscription_renewal(record_key uuid,org uuid,offer jsonb,reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid;current_offer jsonb;r public.subscription_renewal_requests%rowtype;
begin
 actor:=food_identity.require_team_role(org,array['owner']);
 perform 1 from public.organisations where id=org for update;
 perform food_identity.require_team_role(org,array['owner']);
 if record_key is null or offer is null or reference is null or char_length(btrim(reference)) not between 6 and 150 then raise exception 'Invalid renewal request' using errcode='22023';end if;
 select * into r from public.subscription_renewal_requests where id=record_key;
 if found then
 if r.organisation_id=org and r.prior_period::text=offer->>'prior_period' and r.plan_id::text=offer->>'plan_id' and r.starts_on::text=offer->>'starts_on' and r.ends_on::text=offer->>'ends_on' and r.amount_inr::text=offer->>'amount_inr' and r.transfer_reference=btrim(reference) then return record_key;end if;
 raise exception 'Renewal key unavailable' using errcode='22023';end if;
 current_offer:=food_identity.subscription_renewal_offer(org);
 if current_offer is null or current_offer is distinct from offer then raise exception 'Reload current renewal offer' using errcode='55000';end if;
 insert into public.subscription_renewal_requests(id,organisation_id,prior_period,plan_id,starts_on,ends_on,amount_inr,transfer_reference,created_by) values(record_key,org,(offer->>'prior_period')::uuid,(offer->>'plan_id')::uuid,(offer->>'starts_on')::date,(offer->>'ends_on')::date,(offer->>'amount_inr')::numeric,btrim(reference),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'subscription.renewal_requested');
 return record_key;
end $$;
create function food_identity.review_subscription_renewal(target uuid,outcome text,observed_credit numeric,evidence text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.subscription_renewal_requests%rowtype;
begin
 if not food_identity.is_platform_admin() then raise exception 'Platform admin required' using errcode='42501';end if;
 select * into r from public.subscription_renewal_requests where id=target;
 if not found then raise exception 'Renewal unavailable' using errcode='55000';end if;
 perform 1 from public.organisations where id=r.organisation_id for update;
 select * into r from public.subscription_renewal_requests where id=target for update;
 if exists(select 1 from public.organisation_memberships where organisation_id=r.organisation_id and user_id=auth.uid()) then raise exception 'Independent administrator required' using errcode='42501';end if;
 if outcome is null or outcome not in('approved','rejected') or evidence is null or char_length(btrim(evidence)) not between 5 and 1000 or (outcome='approved' and observed_credit is distinct from r.amount_inr) then raise exception 'Exact credit and decision required' using errcode='22023';end if;
 if r.status=outcome and r.decision_note=btrim(evidence) then return;end if;
 if r.status<>'pending' then raise exception 'Renewal already decided' using errcode='55000';end if;
 if outcome='approved' then
 perform food_identity.record_subscription_period(r.id,r.organisation_id,r.plan_id,r.starts_on,r.ends_on,r.transfer_reference,btrim(evidence));
 end if;
 update public.subscription_renewal_requests set status=outcome,decided_by=auth.uid(),decided_at=now(),decision_note=btrim(evidence) where id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(r.organisation_id,auth.uid(),'subscription.renewal_'||outcome);
end $$;
create function food_identity.has_enterprise_export(org uuid)
returns boolean language plpgsql stable security definer set search_path='' as $$
begin
 perform food_identity.require_team_role(org,array['owner','manager']);
 return exists(select 1 from public.organisation_subscription_records s join public.platform_fee_versions p on p.id=s.plan_id where s.organisation_id=org and p.kind='subscription' and p.code='enterprise_analytics' and (now() at time zone 'Asia/Kolkata')::date between s.starts_on and s.ends_on);
end $$;
create function public.subscription_renewal_offer(org uuid) returns jsonb language sql stable set search_path='' as $$select food_identity.subscription_renewal_offer(org)$$;
create function public.request_subscription_renewal(record_key uuid,org uuid,offer jsonb,reference text) returns uuid language sql set search_path='' as $$select food_identity.request_subscription_renewal(record_key,org,offer,reference)$$;
create function public.review_subscription_renewal(target uuid,outcome text,observed_credit numeric,evidence text) returns void language sql set search_path='' as $$select food_identity.review_subscription_renewal(target,outcome,observed_credit,evidence)$$;
create function public.has_enterprise_export(org uuid) returns boolean language sql stable set search_path='' as $$select food_identity.has_enterprise_export(org)$$;
create function public.enterprise_metrics_export(org uuid,start_on date,end_on date) returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if not public.has_enterprise_export(org) then raise exception 'Active enterprise analytics subscription required' using errcode='42501';end if;
 return public.organisation_commerce_metrics(org,start_on,end_on);
end $$;
revoke all on function food_identity.subscription_renewal_offer(uuid),public.subscription_renewal_offer(uuid),food_identity.request_subscription_renewal(uuid,uuid,jsonb,text),public.request_subscription_renewal(uuid,uuid,jsonb,text),food_identity.review_subscription_renewal(uuid,text,numeric,text),public.review_subscription_renewal(uuid,text,numeric,text),food_identity.has_enterprise_export(uuid),public.has_enterprise_export(uuid),public.enterprise_metrics_export(uuid,date,date) from public,anon,authenticated;
grant execute on function food_identity.subscription_renewal_offer(uuid),public.subscription_renewal_offer(uuid),food_identity.request_subscription_renewal(uuid,uuid,jsonb,text),public.request_subscription_renewal(uuid,uuid,jsonb,text),food_identity.review_subscription_renewal(uuid,text,numeric,text),public.review_subscription_renewal(uuid,text,numeric,text),food_identity.has_enterprise_export(uuid),public.has_enterprise_export(uuid),public.enterprise_metrics_export(uuid,date,date) to authenticated;
