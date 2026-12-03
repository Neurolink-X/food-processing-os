-- Scoped independent administrative review of existing order cases.
alter table food_identity.platform_capabilities drop constraint platform_capabilities_capability_check;
alter table food_identity.platform_capabilities add constraint platform_capabilities_capability_check check(capability in('overview','directory','mode','finance','business_review','export_review','dispute_review'));
create or replace function food_identity.set_platform_capability(target_email text,cap text,enabled boolean,reason text)
returns void language plpgsql security definer set search_path='' as $$
declare target uuid;actor uuid:=auth.uid();changed boolean;
begin
 if not food_identity.is_platform_admin() then raise exception 'Root administrator required' using errcode='42501';end if;
 if cap is null or cap not in('overview','directory','mode','finance','business_review','export_review','dispute_review') or enabled is null or reason is null or char_length(btrim(reason)) not between 5 and 500 or target_email is null or char_length(target_email)>254 then raise exception 'Invalid permission change' using errcode='22023';end if;
 select id into target from auth.users where lower(btrim(email))=lower(btrim(target_email)) and email_confirmed_at is not null;
 if target is null or target=actor or exists(select 1 from food_identity.platform_admins where user_id=target) then raise exception 'Verified non-root target required' using errcode='22023';end if;
 if enabled then
 insert into food_identity.platform_capabilities(user_id,capability,granted_by) values(target,cap,actor) on conflict do nothing;
 else delete from food_identity.platform_capabilities where user_id=target and capability=cap;end if;
 changed:=found;
 if changed then insert into food_identity.platform_capability_audit(target_id,capability,enabled,actor_id,reason) values(target,cap,enabled,actor,btrim(reason));end if;
end $$;
create or replace function food_identity.platform_access() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('root',food_identity.is_platform_admin(),'overview',food_identity.is_platform_admin() or food_identity.has_platform_capability('overview'),'directory',food_identity.is_platform_admin() or food_identity.has_platform_capability('directory'),'mode',food_identity.can_platform_mode(),'finance',food_identity.can_platform_finance(),'business_review',food_identity.is_business_reviewer(),'export_review',food_identity.is_export_reviewer(),'dispute_review',food_identity.is_platform_admin() or food_identity.has_platform_capability('dispute_review'))
$$;
create table public.ingredient_case_review_events(
 id uuid primary key,case_id uuid not null references public.ingredient_order_cases(id),
 action text not null check(action in('investigating','recommend_resolution','refer_external','review_closed')),
 note text not null check(char_length(note) between 5 and 1000),
 recorded_by uuid not null references auth.users(id),recorded_at timestamptz not null default now()
);
create index case_review_history on public.ingredient_case_review_events(case_id,recorded_at desc,id);
alter table public.ingredient_case_review_events enable row level security;
revoke all on public.ingredient_case_review_events from public,anon,authenticated;
grant select on public.ingredient_case_review_events to authenticated;
create policy case_review_participants on public.ingredient_case_review_events for select to authenticated using(exists(select 1 from public.ingredient_order_cases c where c.id=case_id));
create function food_identity.can_review_disputes() returns boolean language sql stable security definer set search_path='' as $$select food_identity.is_platform_admin() or food_identity.has_platform_capability('dispute_review')$$;
create function food_identity.dispute_review_queue(page_number integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not food_identity.can_review_disputes() then raise exception 'Dispute review permission required' using errcode='42501';end if;
 if page_number is null or page_number not between 1 and 1000 then raise exception 'Invalid page' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (select c.id,c.order_id,c.category,c.status,c.description,c.refund_amount_inr,c.opened_at,p.buyer_name,p.supplier_name,
 coalesce((select jsonb_agg(to_jsonb(e)) from (select r.id,r.action,r.note,r.recorded_at from public.ingredient_case_review_events r where r.case_id=c.id order by r.recorded_at desc,r.id desc limit 10)e),'[]'::jsonb) as history
 from public.ingredient_order_cases c join public.ingredient_purchase_orders p on p.id=c.order_id
 where c.status in('open','refund_disputed') and not exists(select 1 from public.organisation_memberships m where m.organisation_id in(p.buyer_id,p.supplier_id) and m.user_id=auth.uid())
 order by c.opened_at,c.id limit 26 offset (page_number-1)*25)x),'[]'::jsonb);
end $$;
create function food_identity.record_dispute_review(target_case uuid,event_key uuid,review_action text,review_note text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;c public.ingredient_order_cases%rowtype;prior public.ingredient_case_review_events%rowtype;
begin
 if not food_identity.can_review_disputes() then raise exception 'Dispute review permission required' using errcode='42501';end if;
 select * into c from public.ingredient_order_cases where id=target_case;
 select * into p from public.ingredient_purchase_orders where id=c.order_id;
 if p.id is null or exists(select 1 from public.organisation_memberships m where m.organisation_id in(p.buyer_id,p.supplier_id) and m.user_id=auth.uid()) then raise exception 'Independent reviewer required' using errcode='42501';end if;
 perform 1 from public.organisations where id=p.supplier_id for update;
 if not food_identity.can_review_disputes() or exists(select 1 from public.organisation_memberships m where m.organisation_id in(p.buyer_id,p.supplier_id) and m.user_id=auth.uid()) then raise exception 'Independent reviewer required' using errcode='42501';end if;
 if event_key is null or review_action is null or review_action not in('investigating','recommend_resolution','refer_external','review_closed') or review_note is null or char_length(btrim(review_note)) not between 5 and 1000 then raise exception 'Valid review required' using errcode='22023';end if;
 select * into prior from public.ingredient_case_review_events where id=event_key;
 if found then
 if prior.case_id=target_case and prior.action=review_action and prior.note=btrim(review_note) and prior.recorded_by=auth.uid() then return;end if;
 raise exception 'Review key unavailable' using errcode='22023';end if;
 select * into c from public.ingredient_order_cases where id=target_case;
 if c.status not in('open','refund_disputed') then raise exception 'Active dispute required' using errcode='55000';end if;
 insert into public.ingredient_case_review_events(id,case_id,action,note,recorded_by) values(event_key,target_case,review_action,btrim(review_note),auth.uid());
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,auth.uid(),'ingredient.dispute_review_recorded'),(p.supplier_id,auth.uid(),'ingredient.dispute_review_recorded');
end $$;
create function public.can_review_disputes() returns boolean language sql stable set search_path='' as $$select food_identity.can_review_disputes()$$;
create function public.dispute_review_queue(page_number integer) returns jsonb language sql stable set search_path='' as $$select food_identity.dispute_review_queue(page_number)$$;
create function public.record_dispute_review(target_case uuid,event_key uuid,review_action text,review_note text) returns void language sql set search_path='' as $$select food_identity.record_dispute_review(target_case,event_key,review_action,review_note)$$;
revoke all on function public.can_review_disputes(),food_identity.can_review_disputes(),public.dispute_review_queue(integer),food_identity.dispute_review_queue(integer),public.record_dispute_review(uuid,uuid,text,text),food_identity.record_dispute_review(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.can_review_disputes(),food_identity.can_review_disputes(),public.dispute_review_queue(integer),food_identity.dispute_review_queue(integer),public.record_dispute_review(uuid,uuid,text,text),food_identity.record_dispute_review(uuid,uuid,text,text) to authenticated;
