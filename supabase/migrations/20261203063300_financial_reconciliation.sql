-- Operational receivables/payables derived from immutable order amounts and reconciled transfers.
-- External document/settlement records are evidence only; no payment initiation.
create table public.ingredient_credit_notes(
 case_id uuid primary key references public.ingredient_order_cases(id),
 supplier_id uuid not null references public.organisations(id),
 document_no text not null check(char_length(document_no) between 3 and 80),
 issued_on date not null check(isfinite(issued_on)),
 fiscal_year integer generated always as (extract(year from issued_on)::integer-case when extract(month from issued_on)<4 then 1 else 0 end) stored,
 amount_inr numeric(24,2) not null check(amount_inr>0),
 evidence text not null check(char_length(evidence) between 5 and 500),
 recorded_by uuid not null references auth.users(id),recorded_at timestamptz not null default now(),
 acknowledged_by uuid references auth.users(id),acknowledged_at timestamptz,
 unique(supplier_id,fiscal_year,document_no),check((acknowledged_by is null)=(acknowledged_at is null))
);
create table public.ingredient_commission_settlements(
 order_id uuid primary key references public.ingredient_order_commissions(order_id),
 supplier_id uuid not null references public.organisations(id),
 amount_inr numeric(24,2) not null check(amount_inr>0),
 bank_reference text not null unique check(bank_reference~'^[A-Z0-9][A-Z0-9/-]{5,79}$'),
 evidence text not null check(char_length(evidence) between 5 and 500),
 recorded_by uuid not null references auth.users(id),recorded_at timestamptz not null default now()
);
alter table public.ingredient_credit_notes enable row level security;
alter table public.ingredient_commission_settlements enable row level security;
revoke all on public.ingredient_credit_notes,public.ingredient_commission_settlements from public,anon,authenticated;
grant select on public.ingredient_credit_notes,public.ingredient_commission_settlements to authenticated;
create policy credit_note_participants on public.ingredient_credit_notes for select to authenticated using(exists(select 1 from public.ingredient_order_cases c where c.id=case_id));
create policy settlement_read on public.ingredient_commission_settlements for select to authenticated using((select food_identity.can_platform_finance()) or ((select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=supplier_id and m.user_id=(select auth.uid()) and m.role='owner')));
create function food_identity.record_credit_note(target_case uuid,document_number text,document_date date,source_evidence text)
returns void language plpgsql security definer set search_path='' as $$
declare c public.ingredient_order_cases%rowtype;p public.ingredient_purchase_orders%rowtype;n public.ingredient_credit_notes%rowtype;actor uuid;doc text:=upper(btrim(document_number));
begin
 select * into c from public.ingredient_order_cases where id=target_case;
 select * into p from public.ingredient_purchase_orders where id=c.order_id;
 actor:=food_identity.require_team_role(p.supplier_id,array['owner']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.supplier_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501';end if;
 select * into c from public.ingredient_order_cases where id=target_case;
 if c.status<>'refund_confirmed' or not exists(select 1 from public.ingredient_invoice_records where order_id=p.id) then raise exception 'Confirmed refund and external invoice required' using errcode='55000';end if;
 if doc is null or char_length(doc) not between 3 and 80 or document_date is null or not isfinite(document_date) or document_date<(select invoice_date from public.ingredient_invoice_records where order_id=p.id) or document_date>(now() at time zone 'Asia/Kolkata')::date or source_evidence is null or char_length(btrim(source_evidence)) not between 5 and 500 then raise exception 'Valid credit note evidence required' using errcode='22023';end if;
 select * into n from public.ingredient_credit_notes where case_id=target_case;
 if found then
 if n.document_no=doc and n.issued_on=document_date and n.evidence=btrim(source_evidence) then return;end if;
 raise exception 'Credit note already recorded' using errcode='55000';end if;
 insert into public.ingredient_credit_notes(case_id,supplier_id,document_no,issued_on,amount_inr,evidence,recorded_by) values(target_case,p.supplier_id,doc,document_date,c.refund_amount_inr,btrim(source_evidence),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,actor,'ingredient.credit_note_recorded');
end $$;
create function food_identity.acknowledge_credit_note(target_case uuid)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;actor uuid;
begin
 select o.* into p from public.ingredient_purchase_orders o join public.ingredient_order_cases c on c.order_id=o.id where c.id=target_case;
 actor:=food_identity.require_team_role(p.buyer_id,array['owner']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.buyer_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.supplier_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501';end if;
 if not exists(select 1 from public.ingredient_credit_notes where case_id=target_case) then raise exception 'Credit note unavailable' using errcode='55000';end if;
 update public.ingredient_credit_notes set acknowledged_by=actor,acknowledged_at=now() where case_id=target_case and acknowledged_at is null;
 if found then insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,'ingredient.credit_note_acknowledged');end if;
end $$;
create function food_identity.record_commission_settlement(target_order uuid,observed_credit numeric,reference text,source_evidence text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;c public.ingredient_order_commissions%rowtype;s public.ingredient_commission_settlements%rowtype;ref text:=upper(btrim(reference));
begin
 if not food_identity.can_platform_finance() then raise exception 'Finance permission required' using errcode='42501';end if;
 select * into p from public.ingredient_purchase_orders where id=target_order;
 perform 1 from public.organisations where id=p.supplier_id for update;
 if exists(select 1 from public.organisation_memberships where organisation_id in(p.buyer_id,p.supplier_id) and user_id=auth.uid()) then raise exception 'Independent finance reviewer required' using errcode='42501';end if;
 select * into c from public.ingredient_order_commissions where order_id=target_order;
 if not found or c.accrued_at is null or c.commission_inr<=0 then raise exception 'Accrued positive commission required' using errcode='55000';end if;
 if observed_credit is distinct from c.commission_inr or ref is null or ref!~'^[A-Z0-9][A-Z0-9/-]{5,79}$' or source_evidence is null or char_length(btrim(source_evidence)) not between 5 and 500 then raise exception 'Exact external receipt required' using errcode='22023';end if;
 select * into s from public.ingredient_commission_settlements where order_id=target_order;
 if found then
 if s.amount_inr=observed_credit and s.bank_reference=ref and s.evidence=btrim(source_evidence) then return;end if;
 raise exception 'Commission already settled' using errcode='55000';end if;
 insert into public.ingredient_commission_settlements(order_id,supplier_id,amount_inr,bank_reference,evidence,recorded_by) values(target_order,p.supplier_id,observed_credit,ref,btrim(source_evidence),auth.uid());
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,auth.uid(),'commission.settlement_recorded');
end $$;
create function food_identity.organisation_finance_statement(org uuid,page_number integer)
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
 from public.ingredient_purchase_orders p where p.buyer_id=org or p.supplier_id=org
 ), totals as (
 select coalesce(sum(greatest(landed_total_inr-confirmed_inr,0)) filter(where direction='payable'),0)::text as unpaid_purchases,
 coalesce(sum(greatest(landed_total_inr-confirmed_inr,0)) filter(where direction='receivable'),0)::text as unpaid_sales,
 coalesce(sum(unresolved_refunds_inr) filter(where direction='payable'),0)::text as refund_receivable,
 coalesce(sum(unresolved_refunds_inr) filter(where direction='receivable'),0)::text as refund_payable from rows
 )
 select jsonb_build_object('totals',(select to_jsonb(t) from totals t),'items',coalesce((select jsonb_agg(to_jsonb(x)) from (select r.id,r.issued_at,r.direction,r.counterparty,r.ingredient_name,r.landed_total_inr::text,r.confirmed_inr::text,r.confirmed_refunds_inr::text,r.unresolved_refunds_inr::text,greatest(r.landed_total_inr-r.confirmed_inr,0)::text as unpaid_inr,r.invoiced from rows r order by r.issued_at desc,r.id desc limit 26 offset (page_number-1)*25)x),'[]'::jsonb)) into result;
 return result;
end $$;
create function public.organisation_finance_statement(org uuid,page_number integer) returns jsonb language sql stable set search_path='' as $$select food_identity.organisation_finance_statement(org,page_number)$$;
create function public.record_credit_note(target_case uuid,document_number text,document_date date,source_evidence text) returns void language sql set search_path='' as $$select food_identity.record_credit_note(target_case,document_number,document_date,source_evidence)$$;
create function public.acknowledge_credit_note(target_case uuid) returns void language sql set search_path='' as $$select food_identity.acknowledge_credit_note(target_case)$$;
create function public.record_commission_settlement(target_order uuid,observed_credit numeric,reference text,source_evidence text) returns void language sql set search_path='' as $$select food_identity.record_commission_settlement(target_order,observed_credit,reference,source_evidence)$$;
revoke all on function public.organisation_finance_statement(uuid,integer),food_identity.organisation_finance_statement(uuid,integer),public.record_credit_note(uuid,text,date,text),food_identity.record_credit_note(uuid,text,date,text),public.acknowledge_credit_note(uuid),food_identity.acknowledge_credit_note(uuid),public.record_commission_settlement(uuid,numeric,text,text),food_identity.record_commission_settlement(uuid,numeric,text,text) from public,anon,authenticated;
grant execute on function public.organisation_finance_statement(uuid,integer),food_identity.organisation_finance_statement(uuid,integer),public.record_credit_note(uuid,text,date,text),food_identity.record_credit_note(uuid,text,date,text),public.acknowledge_credit_note(uuid),food_identity.acknowledge_credit_note(uuid),public.record_commission_settlement(uuid,numeric,text,text),food_identity.record_commission_settlement(uuid,numeric,text,text) to authenticated;
