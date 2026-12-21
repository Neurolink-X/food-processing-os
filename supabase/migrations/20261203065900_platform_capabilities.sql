-- Delegated platform permissions are scoped, revocable and audited.
create table food_identity.platform_capabilities(
 user_id uuid not null references auth.users(id) on delete cascade,
 capability text not null check(capability in('overview','directory','mode','finance','business_review','export_review')),
 granted_by uuid not null references auth.users(id),granted_at timestamptz not null default now(),
 primary key(user_id,capability)
);
create table food_identity.platform_capability_audit(
 id bigint generated always as identity primary key,target_id uuid not null,
 capability text not null,enabled boolean not null,actor_id uuid not null,
 reason text not null check(char_length(reason) between 5 and 500),occurred_at timestamptz not null default now()
);
alter table food_identity.platform_capabilities enable row level security;
alter table food_identity.platform_capability_audit enable row level security;
revoke all on food_identity.platform_capabilities,food_identity.platform_capability_audit from public,anon,authenticated;
create function food_identity.has_platform_capability(cap text) returns boolean language sql stable security definer set search_path='' as $$
 select food_identity.verified_actor_email() is not null and exists(select 1 from food_identity.platform_capabilities where user_id=auth.uid() and capability=cap)
$$;
create function food_identity.can_platform_mode() returns boolean language sql stable set search_path='' as $$select food_identity.is_platform_admin() or food_identity.has_platform_capability('mode')$$;
create function food_identity.can_platform_finance() returns boolean language sql stable set search_path='' as $$select food_identity.is_platform_admin() or food_identity.has_platform_capability('finance')$$;
create or replace function food_identity.is_business_reviewer() returns boolean language sql stable security definer set search_path='' as $$
 select food_identity.verified_actor_email() is not null and (exists(select 1 from food_identity.business_reviewers where user_id=auth.uid()) or food_identity.has_platform_capability('business_review'))
$$;
create or replace function food_identity.is_export_reviewer() returns boolean language sql stable security definer set search_path='' as $$
 select food_identity.verified_actor_email() is not null and (exists(select 1 from food_identity.export_reviewers where user_id=auth.uid()) or food_identity.has_platform_capability('export_review'))
$$;
create function food_identity.platform_access() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('root',food_identity.is_platform_admin(),'overview',food_identity.is_platform_admin() or food_identity.has_platform_capability('overview'),'directory',food_identity.is_platform_admin() or food_identity.has_platform_capability('directory'),'mode',food_identity.can_platform_mode(),'finance',food_identity.can_platform_finance(),'business_review',food_identity.is_business_reviewer(),'export_review',food_identity.is_export_reviewer())
$$;
create function food_identity.set_platform_capability(target_email text,cap text,enabled boolean,reason text)
returns void language plpgsql security definer set search_path='' as $$
declare target uuid;actor uuid:=auth.uid();changed boolean;
begin
 if not food_identity.is_platform_admin() then raise exception 'Root administrator required' using errcode='42501';end if;
 if cap is null or cap not in('overview','directory','mode','finance','business_review','export_review') or enabled is null or reason is null or char_length(btrim(reason)) not between 5 and 500 or target_email is null or char_length(target_email)>254 then raise exception 'Invalid permission change' using errcode='22023';end if;
 select id into target from auth.users where lower(btrim(email))=lower(btrim(target_email)) and email_confirmed_at is not null;
 if target is null or target=actor or exists(select 1 from food_identity.platform_admins where user_id=target) then raise exception 'Verified non-root target required' using errcode='22023';end if;
 if enabled then
 insert into food_identity.platform_capabilities(user_id,capability,granted_by) values(target,cap,actor) on conflict do nothing;
 else delete from food_identity.platform_capabilities where user_id=target and capability=cap;end if;
 changed:=found;
 if changed then insert into food_identity.platform_capability_audit(target_id,capability,enabled,actor_id,reason) values(target,cap,enabled,actor,btrim(reason));end if;
end $$;
create function food_identity.platform_permission_records() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not food_identity.is_platform_admin() then raise exception 'Root administrator required' using errcode='42501';end if;
 return jsonb_build_object('grants',coalesce((select jsonb_agg(to_jsonb(x)) from (select u.email,p.capability,p.granted_at from food_identity.platform_capabilities p join auth.users u on u.id=p.user_id order by p.granted_at desc limit 100)x),'[]'::jsonb),'audit',coalesce((select jsonb_agg(to_jsonb(x)) from (select u.email,a.capability,a.enabled,a.reason,a.occurred_at from food_identity.platform_capability_audit a left join auth.users u on u.id=a.target_id order by a.id desc limit 50)x),'[]'::jsonb));
end $$;
create function food_identity.platform_overview() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not (food_identity.is_platform_admin() or food_identity.has_platform_capability('overview')) then raise exception 'Overview permission required' using errcode='42501';end if;
 return jsonb_build_object('organisations',(select count(*) from public.organisations),'verified_accounts',(select count(*) from auth.users where email_confirmed_at is not null),'pending_reviews',(select count(*) from public.organisation_business_reviews where status='pending'),'purchase_orders',(select count(*) from public.ingredient_purchase_orders),'open_rfqs',(select count(*) from public.ingredient_rfqs where status='open'),'manufacturing_projects',(select count(*) from public.manufacturing_projects),'recalls',(select count(*) from public.ingredient_recalls),'pending_backorders',(select count(*) from public.ingredient_backorders where decision='pending'),'shipments_received',(select count(*) from public.ingredient_shipments where delivered_at is not null));
end $$;
create function food_identity.platform_directory(term text,page_number integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare query text:=lower(btrim(coalesce(term,'')));offset_count integer;
begin
 if not (food_identity.is_platform_admin() or food_identity.has_platform_capability('directory')) then raise exception 'Directory permission required' using errcode='42501';end if;
 if char_length(query)>120 or page_number is null or page_number not between 1 and 1000 then raise exception 'Invalid directory query' using errcode='22023';end if;
 offset_count:=(page_number-1)*25;
 return jsonb_build_object('organisations',coalesce((select jsonb_agg(to_jsonb(x)) from (select o.id,o.name,p.business_type,p.city from public.organisations o left join public.organisation_business_profiles p on p.organisation_id=o.id where query='' or strpos(lower(o.name||' '||coalesce(p.legal_name,'')),query)>0 order by o.name,o.id limit 26 offset offset_count)x),'[]'::jsonb),'accounts',coalesce((select jsonb_agg(to_jsonb(x)) from (select u.id,u.email,u.email_confirmed_at is not null as verified,(u.banned_until is not null and u.banned_until>now()) as suspended from auth.users u where query='' or strpos(lower(coalesce(u.email,'')),query)>0 order by u.email,u.id limit 26 offset offset_count)x),'[]'::jsonb));
end $$;
create function public.platform_access() returns jsonb language sql stable set search_path='' as $$select food_identity.platform_access()$$;
create function public.can_manage_platform_finance() returns boolean language sql stable set search_path='' as $$select food_identity.can_platform_finance()$$;
create function public.set_platform_capability(target_email text,cap text,enabled boolean,reason text) returns void language sql set search_path='' as $$select food_identity.set_platform_capability(target_email,cap,enabled,reason)$$;
create function public.platform_permission_records() returns jsonb language sql stable set search_path='' as $$select food_identity.platform_permission_records()$$;
create function public.platform_overview() returns jsonb language sql stable set search_path='' as $$select food_identity.platform_overview()$$;
create function public.platform_directory(term text,page_number integer) returns jsonb language sql stable set search_path='' as $$select food_identity.platform_directory(term,page_number)$$;
revoke all on function food_identity.has_platform_capability(text),food_identity.can_platform_mode(),food_identity.can_platform_finance(),food_identity.platform_access(),food_identity.set_platform_capability(text,text,boolean,text),food_identity.platform_permission_records(),food_identity.platform_overview(),food_identity.platform_directory(text,integer),public.platform_access(),public.can_manage_platform_finance(),public.set_platform_capability(text,text,boolean,text),public.platform_permission_records(),public.platform_overview(),public.platform_directory(text,integer) from public,anon,authenticated;
grant execute on function food_identity.has_platform_capability(text),food_identity.can_platform_mode(),food_identity.can_platform_finance(),food_identity.platform_access(),food_identity.set_platform_capability(text,text,boolean,text),food_identity.platform_permission_records(),food_identity.platform_overview(),food_identity.platform_directory(text,integer),public.platform_access(),public.can_manage_platform_finance(),public.set_platform_capability(text,text,boolean,text),public.platform_permission_records(),public.platform_overview(),public.platform_directory(text,integer) to authenticated;
create or replace function public.can_manage_business_mode() returns boolean language sql stable set search_path='' as $$select food_identity.can_platform_mode()$$;

create or replace function food_identity.set_business_mode(new_mode text,expected_revision integer,change_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare old_state food_identity.business_mode_state%rowtype;
begin
 if not food_identity.can_platform_mode() then raise exception 'Platform admin required' using errcode='42501'; end if;
 if new_mode is null or new_mode not in('ingredients','b2c','agriculture','wholesale','manufacturing','contract','private_label','packaging','trade','machinery','d2c','multipurpose') or expected_revision is null or expected_revision<1
 or change_reason is null or char_length(btrim(change_reason)) not between 5 and 500 then raise exception 'Invalid mode change' using errcode='22023'; end if;
 -- Unsupported verticals are registered but cannot disable all live entry points until their workflows exist.
 if cardinality(food_identity.mode_capabilities(new_mode))=0 then raise exception 'Mode is not operational yet' using errcode='55000'; end if;
 select * into old_state from food_identity.business_mode_state where singleton for update;
 if not found then raise exception 'Mode configuration unavailable' using errcode='55000'; end if;
 if old_state.revision=expected_revision+1 and old_state.mode=new_mode and exists(select 1 from food_identity.business_mode_audit where revision=old_state.revision and actor_id=auth.uid() and reason=btrim(change_reason)) then return old_state.revision; end if;
 if old_state.revision<>expected_revision then raise exception 'Reload current mode' using errcode='55000'; end if;
 if old_state.mode=new_mode then return old_state.revision; end if;
 update food_identity.business_mode_state set mode=new_mode,revision=revision+1,updated_at=now() where singleton;
 insert into food_identity.business_mode_audit(revision,previous_mode,new_mode,actor_id,reason) values(old_state.revision+1,old_state.mode,new_mode,auth.uid(),btrim(change_reason));
 return old_state.revision+1;
end $$;

create or replace function food_identity.record_platform_fee(record_key uuid,fee_kind text,fee_code text,effective date,fee_amount numeric,details text)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.platform_fee_versions%rowtype;
begin
 if not food_identity.can_platform_finance() then raise exception 'Platform admin required' using errcode='42501';end if;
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

create or replace function food_identity.record_subscription_period(record_key uuid,org uuid,plan uuid,starts date,ends date,reference text,details text)
returns uuid language plpgsql security definer set search_path='' as $$
declare s public.organisation_subscription_records%rowtype;p public.platform_fee_versions%rowtype;
begin
 if not food_identity.can_platform_finance() then raise exception 'Platform admin required' using errcode='42501';end if;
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

alter policy fee_admin_read on public.platform_fee_versions using((select food_identity.can_platform_finance()));

alter policy subscription_admin_or_owner_read on public.organisation_subscription_records using((select food_identity.can_platform_finance()) or ((select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=organisation_subscription_records.organisation_id and m.user_id=(select auth.uid()) and m.role='owner')));

create or replace function food_identity.review_order_upi(target uuid,outcome text,reference text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;old public.ingredient_order_upi%rowtype;
begin
 if not food_identity.can_platform_finance() then raise exception 'Platform admin required' using errcode='42501';end if;
 select * into p from public.ingredient_purchase_orders where id=target;
 perform 1 from public.organisations where id=p.supplier_id for update;
 select * into old from public.ingredient_order_upi where order_id=target for update;
 if not found or outcome is null or outcome not in('approved','rejected','revoked') or reference is null or char_length(btrim(reference)) not between 5 and 1000 then raise exception 'Invalid payee review' using errcode='22023';end if;
 if old.proposed_by=auth.uid() or exists(select 1 from public.organisation_memberships where organisation_id in(p.buyer_id,p.supplier_id) and user_id=auth.uid()) then raise exception 'Independent reviewer required' using errcode='42501';end if;
 if old.decision=outcome and old.evidence=btrim(reference) then return;end if;
 if not ((old.decision='pending' and outcome in('approved','rejected')) or (old.decision='approved' and outcome='revoked')) then raise exception 'Invalid review transition' using errcode='55000';end if;
 if outcome='approved' and exists(select 1 from public.ingredient_bank_transfer_reports where order_id=target) then raise exception 'Payment already reported' using errcode='55000';end if;
 update public.ingredient_order_upi set decision=outcome,reviewed_by=auth.uid(),reviewed_at=now(),evidence=btrim(reference) where order_id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,auth.uid(),'ingredient.upi_'||outcome);
end $$;

alter policy order_upi_admin_read on public.ingredient_order_upi using((select food_identity.can_platform_finance()));

create or replace function food_identity.assign_order_commission(target uuid,fee uuid,agreement text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;f public.platform_fee_versions%rowtype;old public.ingredient_order_commissions%rowtype;
begin
 if not food_identity.can_platform_finance() then raise exception 'Platform admin required' using errcode='42501';end if;
 select * into p from public.ingredient_purchase_orders where id=target;
 if not found then raise exception 'Order unavailable' using errcode='55000';end if;
 perform 1 from public.organisations where id=p.supplier_id for update;
 if exists(select 1 from public.organisation_memberships where organisation_id in(p.buyer_id,p.supplier_id) and user_id=auth.uid()) then raise exception 'Independent administrator required' using errcode='42501';end if;
 select * into old from public.ingredient_order_commissions where order_id=target;
 if found then
 if old.fee_id=fee and old.agreement_reference=btrim(agreement) then return;end if;
 raise exception 'Commission agreement immutable' using errcode='55000';end if;
 select * into f from public.platform_fee_versions where id=fee and kind='commission' and effective_on<=(p.issued_at at time zone 'Asia/Kolkata')::date and created_at<=p.issued_at;
 if not found or exists(select 1 from public.platform_fee_versions n where n.kind=f.kind and n.code=f.code and n.effective_on>f.effective_on and n.effective_on<=(p.issued_at at time zone 'Asia/Kolkata')::date and n.created_at<=p.issued_at) then raise exception 'Fee version must be effective when order issued' using errcode='22023';end if;
 if exists(select 1 from public.ingredient_bank_transfer_reports where order_id=target and status='confirmed') then raise exception 'Payment already confirmed' using errcode='55000';end if;
 insert into public.ingredient_order_commissions(order_id,fee_id,goods_inr,rate_percent,agreement_reference,recorded_by) values(target,fee,p.landed_total_inr-p.freight_inr-p.tax_inr,f.amount,btrim(agreement),auth.uid());
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,auth.uid(),'commission.terms_assigned');
end $$;

alter policy commission_admin_read on public.ingredient_order_commissions using((select food_identity.can_platform_finance()));

create or replace function food_identity.review_subscription_renewal(target uuid,outcome text,observed_credit numeric,evidence text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.subscription_renewal_requests%rowtype;
begin
 if not food_identity.can_platform_finance() then raise exception 'Platform admin required' using errcode='42501';end if;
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

alter policy renewal_admin_owner_read on public.subscription_renewal_requests using((select food_identity.can_platform_finance()) or ((select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=subscription_renewal_requests.organisation_id and m.user_id=(select auth.uid()) and m.role='owner')));
