-- Manual INR payment routing. No gateway, no cross-border UPI assumption.
create table public.ingredient_order_upi(
 order_id uuid primary key references public.ingredient_purchase_orders(id),
 vpa text not null check(vpa ~ '^[a-zA-Z0-9._-]{2,100}@[a-zA-Z0-9.-]{2,50}$'),
 payee_name text not null check(char_length(btrim(payee_name)) between 2 and 150),
 proposed_by uuid not null references auth.users(id),proposed_at timestamptz not null default now(),
 decision text not null default 'pending' check(decision in('pending','approved','rejected','revoked')),
 reviewed_by uuid references auth.users(id),reviewed_at timestamptz,
 evidence text check(char_length(btrim(evidence)) between 5 and 1000)
);
alter table public.ingredient_order_upi enable row level security;
revoke all on public.ingredient_order_upi from public,anon,authenticated;
grant select on public.ingredient_order_upi to authenticated;
create policy order_upi_admin_read on public.ingredient_order_upi for select to authenticated using((select food_identity.is_platform_admin()));
create policy order_upi_party_read on public.ingredient_order_upi for select to authenticated using(
 (select food_identity.verified_actor_email()) is not null and exists(
 select 1 from public.ingredient_purchase_orders p join public.organisation_memberships m on m.organisation_id in(p.buyer_id,p.supplier_id)
 where p.id=ingredient_order_upi.order_id and m.user_id=(select auth.uid()) and (m.organisation_id=p.supplier_id or ingredient_order_upi.decision='approved'))
);
create function food_identity.propose_order_upi(target uuid,upi text,name text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;actor uuid;old public.ingredient_order_upi%rowtype;
begin
 select * into p from public.ingredient_purchase_orders where id=target;
 actor:=food_identity.require_team_role(p.supplier_id,array['owner']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.supplier_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501';end if;
 select * into old from public.ingredient_order_upi where order_id=target;
 if found then
 if old.vpa=btrim(upi) and old.payee_name=btrim(name) then return;end if;
 raise exception 'Payment destination already recorded; contact administrator' using errcode='55000';end if;
 if exists(select 1 from public.ingredient_bank_transfer_reports where order_id=target) then raise exception 'Payment already reported' using errcode='55000';end if;
 insert into public.ingredient_order_upi(order_id,vpa,payee_name,proposed_by) values(target,btrim(upi),btrim(name),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,actor,'ingredient.upi_proposed');
end $$;
create function food_identity.review_order_upi(target uuid,outcome text,reference text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;old public.ingredient_order_upi%rowtype;
begin
 if not food_identity.is_platform_admin() then raise exception 'Platform admin required' using errcode='42501';end if;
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
create function public.propose_order_upi(target uuid,upi text,name text) returns void language sql set search_path='' as $$select food_identity.propose_order_upi(target,upi,name)$$;
create function public.review_order_upi(target uuid,outcome text,reference text) returns void language sql set search_path='' as $$select food_identity.review_order_upi(target,outcome,reference)$$;
revoke all on function public.propose_order_upi(uuid,text,text),food_identity.propose_order_upi(uuid,text,text),public.review_order_upi(uuid,text,text),food_identity.review_order_upi(uuid,text,text) from public,anon,authenticated;
grant execute on function public.propose_order_upi(uuid,text,text),food_identity.propose_order_upi(uuid,text,text),public.review_order_upi(uuid,text,text),food_identity.review_order_upi(uuid,text,text) to authenticated;
