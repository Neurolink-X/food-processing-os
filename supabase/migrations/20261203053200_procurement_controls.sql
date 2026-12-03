-- Optional buyer controls. All ingredient order issuance paths share the database gate.
create table public.procurement_policies (
 buyer_id uuid primary key references public.organisations(id),
 approval_required boolean not null default false,
 monthly_limit_inr numeric(24,2) check(monthly_limit_inr>0),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default now()
);
create table public.procurement_approvals (
 rfq_id uuid not null,
 revision integer not null,
 buyer_id uuid not null references public.organisations(id),
 amount_inr numeric(24,2) not null check(amount_inr>0),
 requested_by uuid not null references auth.users(id),
 requested_at timestamptz not null default now(),
 decision text not null default 'pending' check(decision in('pending','approved','rejected')),
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 decision_note text check(char_length(decision_note) between 3 and 500),
 order_id uuid unique references public.ingredient_purchase_orders(id),
 primary key(rfq_id,revision),
 foreign key(rfq_id,revision) references public.ingredient_quote_revisions(rfq_id,revision),
 check((decision='pending' and reviewed_by is null and reviewed_at is null and decision_note is null)
 or (decision<>'pending' and reviewed_by is not null and reviewed_by<>requested_by and reviewed_at is not null and decision_note is not null)),
 check(order_id is null or decision='approved')
);
create index procurement_approvals_buyer_idx on public.procurement_approvals(buyer_id,requested_at desc);
create table public.procurement_saved_suppliers (
 buyer_id uuid not null references public.organisations(id),
 supplier_id uuid not null references public.organisations(id),
 supplier_name text not null,
 source_rfq uuid not null references public.ingredient_rfqs(id),
 saved_by uuid not null references auth.users(id),
 saved_at timestamptz not null default now(),
 primary key(buyer_id,supplier_id),check(buyer_id<>supplier_id)
);
alter table public.procurement_policies enable row level security;
alter table public.procurement_approvals enable row level security;
alter table public.procurement_saved_suppliers enable row level security;
revoke all on public.procurement_policies,public.procurement_approvals,public.procurement_saved_suppliers from public,anon,authenticated;
grant select on public.procurement_policies,public.procurement_approvals,public.procurement_saved_suppliers to authenticated;
create policy procurement_policy_read on public.procurement_policies for select to authenticated using(
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=buyer_id and m.user_id=(select auth.uid()) and m.role in('owner','manager')));
create policy procurement_approval_read on public.procurement_approvals for select to authenticated using(
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=buyer_id and m.user_id=(select auth.uid()) and m.role in('owner','manager')));
create policy procurement_saved_read on public.procurement_saved_suppliers for select to authenticated using(
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=buyer_id and m.user_id=(select auth.uid()) and m.role in('owner','manager')));

create function food_identity.procurement_lock(buyer uuid) returns void language sql set search_path='' as $$
 select pg_advisory_xact_lock(hashtextextended('procurement-policy:'||buyer::text,0))
$$;
revoke all on function food_identity.procurement_lock(uuid) from public,anon,authenticated;

create function food_identity.configure_procurement(buyer uuid,require_approval boolean,monthly_cap numeric)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
 actor:=food_identity.require_team_role(buyer,array['owner']);
 if require_approval is null or (monthly_cap is not null and (monthly_cap<=0 or monthly_cap>=1e22 or monthly_cap<>round(monthly_cap,2))) then
  raise exception 'Invalid procurement policy' using errcode='22023';end if;
 perform food_identity.procurement_lock(buyer);
 perform food_identity.require_team_role(buyer,array['owner']);
 insert into public.procurement_policies(buyer_id,approval_required,monthly_limit_inr,updated_by)
 values(buyer,require_approval,monthly_cap,actor)
 on conflict(buyer_id) do update set approval_required=excluded.approval_required,monthly_limit_inr=excluded.monthly_limit_inr,updated_by=excluded.updated_by,updated_at=now();
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(buyer,actor,'procurement.policy_updated');
end $$;

create function food_identity.request_procurement_approval(buyer uuid,request_id uuid,quote_revision integer)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid; r public.ingredient_rfqs%rowtype; q public.ingredient_quote_revisions%rowtype;
begin
 actor:=food_identity.require_team_role(buyer,array['owner','manager']);
 select * into r from public.ingredient_rfqs where id=request_id and buyer_id=buyer for update;
 if not found then raise exception 'Buyer request unavailable' using errcode='42501';end if;
 select * into q from public.ingredient_quote_revisions where rfq_id=request_id order by revision desc limit 1;
 if r.status<>'open' or r.needed_by<(now() at time zone 'Asia/Kolkata')::date or q.revision is distinct from quote_revision or q.valid_through<(now() at time zone 'Asia/Kolkata')::date or not food_identity.supplier_is_eligible(r.supplier_id) then
  raise exception 'Current eligible quotation required' using errcode='55000';end if;
 insert into public.procurement_approvals(rfq_id,revision,buyer_id,amount_inr,requested_by)
 values(request_id,quote_revision,buyer,q.landed_total_inr,actor) on conflict(rfq_id,revision) do nothing;
 if found then insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(buyer,actor,'procurement.approval_requested');end if;
end $$;

create function food_identity.review_procurement_approval(buyer uuid,request_id uuid,quote_revision integer,outcome text,note text)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid; a public.procurement_approvals%rowtype; r public.ingredient_rfqs%rowtype; q public.ingredient_quote_revisions%rowtype;
begin
 actor:=food_identity.require_team_role(buyer,array['owner']);
 if outcome is null or outcome not in('approved','rejected') or note is null or char_length(btrim(note)) not between 3 and 500 then raise exception 'Decision and reason required' using errcode='22023';end if;
 select * into r from public.ingredient_rfqs where id=request_id and buyer_id=buyer for update;
 if not found then raise exception 'Buyer request unavailable' using errcode='42501';end if;
 select * into a from public.procurement_approvals where rfq_id=request_id and revision=quote_revision and buyer_id=buyer for update;
 if not found or a.requested_by=actor then raise exception 'Independent buyer owner required' using errcode='42501';end if;
 if a.decision=outcome and a.reviewed_by=actor and a.decision_note=btrim(note) then return;end if;
 if a.decision<>'pending' then raise exception 'Decision already recorded' using errcode='55000';end if;
 select * into q from public.ingredient_quote_revisions where rfq_id=request_id order by revision desc limit 1;
 if outcome='approved' and (r.status<>'open' or r.needed_by<(now() at time zone 'Asia/Kolkata')::date or q.revision is distinct from quote_revision or q.valid_through<(now() at time zone 'Asia/Kolkata')::date or q.landed_total_inr is distinct from a.amount_inr or not food_identity.supplier_is_eligible(r.supplier_id)) then
  raise exception 'Quote changed or expired' using errcode='55000';end if;
 update public.procurement_approvals set decision=outcome,reviewed_by=actor,reviewed_at=now(),decision_note=btrim(note)
 where rfq_id=request_id and revision=quote_revision;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(buyer,actor,'procurement.approval_'||outcome);
end $$;

create function food_identity.procurement_month_total(buyer uuid)
returns numeric language sql volatile set search_path='' as $$
 select coalesce(sum(landed_total_inr),0) from public.ingredient_purchase_orders
 where buyer_id=buyer and issued_at >= (date_trunc('month',now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')
 and issued_at < ((date_trunc('month',now() at time zone 'Asia/Kolkata')+interval '1 month') at time zone 'Asia/Kolkata')
$$;
revoke all on function food_identity.procurement_month_total(uuid) from public,anon,authenticated;

create function food_identity.procurement_summary(buyer uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p public.procurement_policies%rowtype; total numeric;
begin
 perform food_identity.require_team_role(buyer,array['owner','manager']);
 select * into p from public.procurement_policies where buyer_id=buyer;
 total:=food_identity.procurement_month_total(buyer);
 return jsonb_build_object('approval_required',coalesce(p.approval_required,false),'monthly_limit_inr',p.monthly_limit_inr::text,'committed_inr',total::text,
 'remaining_inr',case when p.monthly_limit_inr is null then null else (p.monthly_limit_inr-total)::text end);
end $$;

create function food_identity.enforce_procurement_order()
returns trigger language plpgsql security definer set search_path='' as $$
declare p public.procurement_policies%rowtype;
begin
 perform food_identity.procurement_lock(new.buyer_id);
 perform food_identity.require_team_role(new.buyer_id,array['owner']);
 select * into p from public.procurement_policies where buyer_id=new.buyer_id;
 if p.monthly_limit_inr is not null and food_identity.procurement_month_total(new.buyer_id)+new.landed_total_inr>p.monthly_limit_inr then
  raise exception 'Monthly procurement limit exceeded' using errcode='55000';end if;
 if coalesce(p.approval_required,false) and not exists(
  select 1 from public.procurement_approvals a where a.rfq_id=new.rfq_id and a.revision=new.accepted_revision and a.buyer_id=new.buyer_id and a.amount_inr=new.landed_total_inr and a.decision='approved' and a.order_id is null
 ) then raise exception 'Independent approval of current quotation required' using errcode='55000';end if;
 return new;
end $$;
-- Volatile trigger queries must see prior orders inside the same multi-order transaction.
create function food_identity.link_procurement_order()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.procurement_approvals set order_id=new.id where rfq_id=new.rfq_id and revision=new.accepted_revision and buyer_id=new.buyer_id and amount_inr=new.landed_total_inr and decision='approved' and order_id is null;
 return new;
end $$;
revoke all on function food_identity.enforce_procurement_order(),food_identity.link_procurement_order() from public,anon,authenticated;
create trigger procurement_order_gate before insert on public.ingredient_purchase_orders for each row execute function food_identity.enforce_procurement_order();
create trigger procurement_order_link after insert on public.ingredient_purchase_orders for each row execute function food_identity.link_procurement_order();

create function food_identity.save_procurement_supplier(buyer uuid,request_id uuid,keep boolean)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid; r public.ingredient_rfqs%rowtype; label text;
begin
 actor:=food_identity.require_team_role(buyer,array['owner','manager']);
 if keep is null then raise exception 'Save or remove required' using errcode='22023';end if;
 select * into r from public.ingredient_rfqs where id=request_id and buyer_id=buyer;
 if not found then raise exception 'Buyer request unavailable' using errcode='42501';end if;
 if keep then
  select coalesce(r.supplier_name,p.legal_name) into label from public.organisation_business_profiles p where p.organisation_id=r.supplier_id;
  if label is null then raise exception 'Supplier name unavailable' using errcode='55000';end if;
  insert into public.procurement_saved_suppliers(buyer_id,supplier_id,supplier_name,source_rfq,saved_by)
  values(buyer,r.supplier_id,label,request_id,actor) on conflict(buyer_id,supplier_id) do nothing;
 else
  delete from public.procurement_saved_suppliers where buyer_id=buyer and supplier_id=r.supplier_id;
 end if;
 if found then insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(buyer,actor,case when keep then 'procurement.supplier_saved' else 'procurement.supplier_removed' end);end if;
end $$;

create function public.configure_procurement(buyer uuid,require_approval boolean,monthly_cap numeric) returns void language sql set search_path='' as $$select food_identity.configure_procurement(buyer,require_approval,monthly_cap)$$;
create function public.request_procurement_approval(buyer uuid,request_id uuid,quote_revision integer) returns void language sql set search_path='' as $$select food_identity.request_procurement_approval(buyer,request_id,quote_revision)$$;
create function public.review_procurement_approval(buyer uuid,request_id uuid,quote_revision integer,outcome text,note text) returns void language sql set search_path='' as $$select food_identity.review_procurement_approval(buyer,request_id,quote_revision,outcome,note)$$;
create function public.procurement_summary(buyer uuid) returns jsonb language sql volatile set search_path='' as $$select food_identity.procurement_summary(buyer)$$;
create function public.save_procurement_supplier(buyer uuid,request_id uuid,keep boolean) returns void language sql set search_path='' as $$select food_identity.save_procurement_supplier(buyer,request_id,keep)$$;
revoke all on function public.configure_procurement(uuid,boolean,numeric),food_identity.configure_procurement(uuid,boolean,numeric),public.request_procurement_approval(uuid,uuid,integer),food_identity.request_procurement_approval(uuid,uuid,integer),public.review_procurement_approval(uuid,uuid,integer,text,text),food_identity.review_procurement_approval(uuid,uuid,integer,text,text),public.procurement_summary(uuid),food_identity.procurement_summary(uuid),public.save_procurement_supplier(uuid,uuid,boolean),food_identity.save_procurement_supplier(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.configure_procurement(uuid,boolean,numeric),food_identity.configure_procurement(uuid,boolean,numeric),public.request_procurement_approval(uuid,uuid,integer),food_identity.request_procurement_approval(uuid,uuid,integer),public.review_procurement_approval(uuid,uuid,integer,text,text),food_identity.review_procurement_approval(uuid,uuid,integer,text,text),public.procurement_summary(uuid),food_identity.procurement_summary(uuid),public.save_procurement_supplier(uuid,uuid,boolean),food_identity.save_procurement_supplier(uuid,uuid,boolean) to authenticated;
