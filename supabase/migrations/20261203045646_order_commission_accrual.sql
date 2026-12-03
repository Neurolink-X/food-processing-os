-- Explicit per-order commission agreement, no deduction from externally paid funds.
create table public.ingredient_order_commissions(
 order_id uuid primary key references public.ingredient_purchase_orders(id),
 fee_id uuid not null references public.platform_fee_versions(id),
 goods_inr numeric(24,2) not null check(goods_inr>=0),
 rate_percent numeric(5,2) not null check(rate_percent between 0 and 100),
 commission_inr numeric(24,2) generated always as (round(goods_inr*rate_percent/100,2)) stored,
 agreement_reference text not null check(char_length(btrim(agreement_reference)) between 5 and 150),
 recorded_by uuid not null references auth.users(id),recorded_at timestamptz not null default now(),
 accepted_by uuid references auth.users(id),accepted_at timestamptz,
 accrued_at timestamptz,transfer_id uuid unique references public.ingredient_bank_transfer_reports(id),
 check((accepted_by is null)=(accepted_at is null)),check((accrued_at is null)=(transfer_id is null)),
 check(accrued_at is null or accepted_at is not null)
);
alter table public.ingredient_order_commissions enable row level security;
revoke all on public.ingredient_order_commissions from public,anon,authenticated;
grant select on public.ingredient_order_commissions to authenticated;
create policy commission_admin_read on public.ingredient_order_commissions for select to authenticated using((select food_identity.is_platform_admin()));
create policy commission_supplier_read on public.ingredient_order_commissions for select to authenticated using(
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.ingredient_purchase_orders p join public.organisation_memberships m on m.organisation_id=p.supplier_id where p.id=ingredient_order_commissions.order_id and m.user_id=(select auth.uid()) and m.role='owner')
);
create function food_identity.assign_order_commission(target uuid,fee uuid,agreement text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;f public.platform_fee_versions%rowtype;old public.ingredient_order_commissions%rowtype;
begin
 if not food_identity.is_platform_admin() then raise exception 'Platform admin required' using errcode='42501';end if;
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
create function food_identity.accept_order_commission(target uuid)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;old public.ingredient_order_commissions%rowtype;actor uuid;
begin
 select * into p from public.ingredient_purchase_orders where id=target;
 actor:=food_identity.require_team_role(p.supplier_id,array['owner']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.supplier_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501';end if;
 select * into old from public.ingredient_order_commissions where order_id=target;
 if not found then raise exception 'No commission agreement' using errcode='55000';end if;
 if old.accepted_at is not null then return;end if;
 if exists(select 1 from public.ingredient_bank_transfer_reports where order_id=target and status='confirmed') then raise exception 'Payment already confirmed' using errcode='55000';end if;
 update public.ingredient_order_commissions set accepted_by=actor,accepted_at=now() where order_id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,actor,'commission.terms_accepted');
end $$;
create function food_identity.accrue_order_commission()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='confirmed' and old.status is distinct from new.status then
 update public.ingredient_order_commissions set accrued_at=now(),transfer_id=new.id where order_id=new.order_id and accepted_at is not null and accrued_at is null;
 end if;
 return new;
end $$;
revoke all on function food_identity.accrue_order_commission() from public,anon,authenticated;
create trigger accrue_ingredient_order_commission after update of status on public.ingredient_bank_transfer_reports for each row execute function food_identity.accrue_order_commission();
create function public.assign_order_commission(target uuid,fee uuid,agreement text) returns void language sql set search_path='' as $$select food_identity.assign_order_commission(target,fee,agreement)$$;
create function public.accept_order_commission(target uuid) returns void language sql set search_path='' as $$select food_identity.accept_order_commission(target)$$;
revoke all on function public.assign_order_commission(uuid,uuid,text),food_identity.assign_order_commission(uuid,uuid,text),public.accept_order_commission(uuid),food_identity.accept_order_commission(uuid) from public,anon,authenticated;
grant execute on function public.assign_order_commission(uuid,uuid,text),food_identity.assign_order_commission(uuid,uuid,text),public.accept_order_commission(uuid),food_identity.accept_order_commission(uuid) to authenticated;
