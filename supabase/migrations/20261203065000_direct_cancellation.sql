-- Unpaid direct orders may be cancelled without deleting historic order evidence.
create table public.direct_order_cancellations(
 order_id uuid primary key references public.ingredient_purchase_orders(id),
 cancelled_by uuid not null references auth.users(id),cancelled_at timestamptz not null default now(),
 reason text not null check(char_length(reason) between 5 and 500)
);
alter table public.direct_order_cancellations enable row level security;
revoke all on public.direct_order_cancellations from public,anon,authenticated;
grant select on public.direct_order_cancellations to authenticated;
create policy cancellation_participant on public.direct_order_cancellations for select to authenticated using(exists(select 1 from public.ingredient_purchase_orders p where p.id=order_id));
create function food_identity.cancel_direct_order(target_order uuid,reason_text text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;actor uuid;prior public.direct_order_cancellations%rowtype;
begin
 select * into p from public.ingredient_purchase_orders where id=target_order;
 actor:=food_identity.require_team_role(p.buyer_id,array['owner']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.buyer_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.supplier_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501';end if;
 if reason_text is null or char_length(btrim(reason_text)) not between 5 and 500 then raise exception 'Cancellation reason required' using errcode='22023';end if;
 if not exists(select 1 from public.ingredient_rfqs where id=p.rfq_id and direct_offer_id is not null) then raise exception 'Direct order required' using errcode='55000';end if;
 select * into prior from public.direct_order_cancellations where order_id=target_order;
 if found then
 if prior.cancelled_by=actor and prior.reason=btrim(reason_text) then return;end if;
 raise exception 'Order already cancelled' using errcode='55000';end if;
 if exists(select 1 from public.ingredient_bank_transfer_reports where order_id=target_order and status in('pending','confirmed'))
 or exists(select 1 from public.ingredient_shipments where order_id=target_order)
 or exists(select 1 from public.ingredient_invoice_records where order_id=target_order) then raise exception 'Payment or invoice requires case resolution instead' using errcode='55000';end if;
 insert into public.direct_order_cancellations(order_id,cancelled_by,reason) values(target_order,actor,btrim(reason_text));
 update public.ingredient_stock_reservations set released_at=now() where order_id=target_order and released_at is null;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,'ingredient.direct_cancelled'),(p.supplier_id,actor,'ingredient.direct_cancelled');
end $$;
-- Same lock as payment and reservation RPCs. Reject new commercial side-effects after cancellation.
create function food_identity.guard_cancelled_direct_order()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.direct_order_cancellations where order_id=new.order_id) then raise exception 'Direct order cancelled' using errcode='55000';end if;
 return new;
end $$;
revoke all on function food_identity.guard_cancelled_direct_order() from public,anon,authenticated;
create trigger no_cancelled_reservation before insert on public.ingredient_stock_reservations for each row execute function food_identity.guard_cancelled_direct_order();
create trigger no_cancelled_payment before insert on public.ingredient_bank_transfer_reports for each row execute function food_identity.guard_cancelled_direct_order();
create trigger no_cancelled_shipment before insert on public.ingredient_shipments for each row execute function food_identity.guard_cancelled_direct_order();
create trigger no_cancelled_part before insert on public.ingredient_shipment_parts for each row execute function food_identity.guard_cancelled_direct_order();
create trigger no_cancelled_invoice before insert on public.ingredient_invoice_records for each row execute function food_identity.guard_cancelled_direct_order();
create trigger no_cancelled_backorder before insert on public.ingredient_backorders for each row execute function food_identity.guard_cancelled_direct_order();
create trigger no_cancelled_upi before insert on public.ingredient_order_upi for each row execute function food_identity.guard_cancelled_direct_order();
create trigger no_cancelled_commission before insert on public.ingredient_order_commissions for each row execute function food_identity.guard_cancelled_direct_order();
create function public.cancel_direct_order(target_order uuid,reason_text text) returns void language sql set search_path='' as $$select food_identity.cancel_direct_order(target_order,reason_text)$$;
revoke all on function public.cancel_direct_order(uuid,text),food_identity.cancel_direct_order(uuid,text) from public,anon,authenticated;
grant execute on function public.cancel_direct_order(uuid,text),food_identity.cancel_direct_order(uuid,text) to authenticated;

create or replace function food_identity.organisation_finance_statement(org uuid,page_number integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 perform food_identity.require_team_role(org,array['owner','manager']);
 if page_number is null or page_number not between 1 and 1000 then raise exception 'Invalid page' using errcode='22023';end if;
 with rows as (
 select p.id,p.issued_at,case when p.buyer_id=org then 'payable' else 'receivable' end as direction,
 case when p.buyer_id=org then p.supplier_name else p.buyer_name end as counterparty,p.ingredient_name,p.landed_total_inr,
 coalesce((select sum(t.reported_total_inr) from public.ingredient_bank_transfer_reports t where t.order_id=p.id and t.status='confirmed'),0) as confirmed_inr,
 coalesce((select sum(c.refund_amount_inr) from public.ingredient_order_cases c where c.order_id=p.id and c.status='refund_confirmed'),0) as confirmed_refunds_inr,
 coalesce((select sum(c.refund_amount_inr) from public.ingredient_order_cases c where c.order_id=p.id and c.status in('refund_approved','refund_sent','refund_disputed')),0) as unresolved_refunds_inr,
 exists(select 1 from public.ingredient_invoice_records i where i.order_id=p.id) as invoiced
 from public.ingredient_purchase_orders p where (p.buyer_id=org or p.supplier_id=org) and not exists(select 1 from public.direct_order_cancellations c where c.order_id=p.id)
 ), totals as (
 select coalesce(sum(greatest(landed_total_inr-confirmed_inr,0)) filter(where direction='payable'),0)::text as unpaid_purchases,
 coalesce(sum(greatest(landed_total_inr-confirmed_inr,0)) filter(where direction='receivable'),0)::text as unpaid_sales,
 coalesce(sum(unresolved_refunds_inr) filter(where direction='payable'),0)::text as refund_receivable,
 coalesce(sum(unresolved_refunds_inr) filter(where direction='receivable'),0)::text as refund_payable from rows
 )
 select jsonb_build_object('totals',(select to_jsonb(t) from totals t),'items',coalesce((select jsonb_agg(to_jsonb(x)) from (select r.id,r.issued_at,r.direction,r.counterparty,r.ingredient_name,r.landed_total_inr::text,r.confirmed_inr::text,r.confirmed_refunds_inr::text,r.unresolved_refunds_inr::text,greatest(r.landed_total_inr-r.confirmed_inr,0)::text as unpaid_inr,r.invoiced from rows r order by r.issued_at desc,r.id desc limit 26 offset (page_number-1)*25)x),'[]'::jsonb)) into result;
 return result;
end $$;
