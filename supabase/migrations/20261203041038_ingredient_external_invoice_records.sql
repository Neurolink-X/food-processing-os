-- Record a supplier-issued external invoice against the immutable purchase-order amounts.
-- This is not a tax-rate engine or government invoice registration.
create table public.ingredient_invoice_records (
 order_id uuid primary key references public.ingredient_purchase_orders(id),
 supplier_id uuid not null references public.organisations(id),
 invoice_number text not null check(char_length(btrim(invoice_number)) between 1 and 80),
 invoice_date date not null check(isfinite(invoice_date)),
 fiscal_year integer generated always as (extract(year from invoice_date)::integer - case when extract(month from invoice_date)<4 then 1 else 0 end) stored,
 document_kind text not null check(document_kind in('tax_invoice','commercial_invoice')),
 seller_gstin text, buyer_gstin text, hsn text, place_of_supply text not null check(char_length(btrim(place_of_supply)) between 2 and 120),
 seller_address text not null check(char_length(btrim(seller_address)) between 10 and 500),
 buyer_address text not null check(char_length(btrim(buyer_address)) between 10 and 500),
 goods_inr numeric(24,2) not null check(goods_inr>=0),
 freight_inr numeric(24,2) not null check(freight_inr>=0),
 cgst_inr numeric(24,2) not null check(cgst_inr>=0),
 sgst_inr numeric(24,2) not null check(sgst_inr>=0),
 igst_inr numeric(24,2) not null check(igst_inr>=0),
 other_tax_inr numeric(24,2) not null check(other_tax_inr>=0),
 total_inr numeric(24,2) not null check(total_inr=goods_inr+freight_inr+cgst_inr+sgst_inr+igst_inr+other_tax_inr),
 evidence_reference text not null check(char_length(btrim(evidence_reference)) between 3 and 200),
 recorded_by uuid not null references auth.users(id), recorded_at timestamptz not null default now(),
 acknowledged_by uuid references auth.users(id), acknowledged_at timestamptz,
 check((acknowledged_by is null)=(acknowledged_at is null)),
 check(document_kind<>'tax_invoice' or (seller_gstin is not null and hsn is not null)),
 unique(supplier_id,fiscal_year,invoice_number)
);
alter table public.ingredient_invoice_records enable row level security;
revoke all on public.ingredient_invoice_records from public,anon,authenticated;
grant select on public.ingredient_invoice_records to authenticated;
create policy invoice_order_participants on public.ingredient_invoice_records for select to authenticated using (exists(select 1 from public.ingredient_purchase_orders p where p.id=order_id));
create function food_identity.record_ingredient_invoice(target_order uuid,invoice_no text,issued_on date,kind text,seller_tax_id text,buyer_tax_id text,classification text,supply_place text,seller_location text,buyer_location text,cgst numeric,sgst numeric,igst numeric,other_tax numeric,source_ref text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype; r public.ingredient_invoice_records%rowtype; actor uuid;
 no text:=upper(btrim(invoice_no)); seller text:=nullif(upper(btrim(seller_tax_id)),''); buyer text:=nullif(upper(btrim(buyer_tax_id)),''); h text:=nullif(btrim(classification),'');
begin
 select * into p from public.ingredient_purchase_orders where id=target_order;
 perform 1 from public.organisations where id in(p.buyer_id,p.supplier_id) order by id for update;
 actor:=food_identity.require_team_role(p.supplier_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent supplier owner required' using errcode='42501'; end if;
 if kind is null or kind not in('tax_invoice','commercial_invoice') or no is null or char_length(no) not between 1 and 80
 or issued_on is null or not isfinite(issued_on) or issued_on<(p.issued_at at time zone 'Asia/Kolkata')::date or issued_on>(now() at time zone 'Asia/Kolkata')::date
 or (seller is not null and seller !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$')
 or (buyer is not null and buyer !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$')
 or (h is not null and h !~ '^[0-9]{2,8}$')
 or (kind='tax_invoice' and (seller is null or h is null))
 or exists(select 1 from unnest(array[cgst,sgst,igst,other_tax]) n where n is null or n<0 or n<>round(n,2) or n>=10000000000)
 or cgst+sgst+igst+other_tax<>p.tax_inr or (kind='commercial_invoice' and (cgst+sgst+igst)>0)
 then raise exception 'Invoice data or tax does not match order' using errcode='22023'; end if;
 select * into r from public.ingredient_invoice_records where order_id=target_order;
 if found then
 if r.invoice_number=no and r.invoice_date=issued_on and r.document_kind=kind and r.seller_gstin is not distinct from seller and r.buyer_gstin is not distinct from buyer and r.hsn is not distinct from h and r.place_of_supply=btrim(supply_place) and r.seller_address=btrim(seller_location) and r.buyer_address=btrim(buyer_location) and r.cgst_inr=cgst and r.sgst_inr=sgst and r.igst_inr=igst and r.other_tax_inr=other_tax and r.evidence_reference=btrim(source_ref) then return; end if;
 raise exception 'Invoice already recorded; use dispute/correction workflow' using errcode='55000'; end if;
 insert into public.ingredient_invoice_records(order_id,supplier_id,invoice_number,invoice_date,document_kind,seller_gstin,buyer_gstin,hsn,place_of_supply,seller_address,buyer_address,goods_inr,freight_inr,cgst_inr,sgst_inr,igst_inr,other_tax_inr,total_inr,evidence_reference,recorded_by)
 values(target_order,p.supplier_id,no,issued_on,kind,seller,buyer,h,btrim(supply_place),btrim(seller_location),btrim(buyer_location),p.landed_total_inr-p.freight_inr-p.tax_inr,p.freight_inr,cgst,sgst,igst,other_tax,p.landed_total_inr,btrim(source_ref),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,actor,'ingredient.external_invoice_recorded');
end $$;
create function food_identity.acknowledge_ingredient_invoice(target_order uuid)
returns void language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype; actor uuid;
begin
 select * into p from public.ingredient_purchase_orders where id=target_order;
 perform 1 from public.organisations where id in(p.buyer_id,p.supplier_id) order by id for update;
 actor:=food_identity.require_team_role(p.buyer_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.supplier_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501'; end if;
 if not exists(select 1 from public.ingredient_invoice_records where order_id=target_order) then raise exception 'Invoice record required' using errcode='55000'; end if;
 update public.ingredient_invoice_records set acknowledged_by=actor,acknowledged_at=now() where order_id=target_order and acknowledged_at is null;
 if found then insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,'ingredient.external_invoice_acknowledged'); end if;
end $$;
create function public.record_ingredient_invoice(target_order uuid,invoice_no text,issued_on date,kind text,seller_tax_id text,buyer_tax_id text,classification text,supply_place text,seller_location text,buyer_location text,cgst numeric,sgst numeric,igst numeric,other_tax numeric,source_ref text)
returns void language sql set search_path='' as $$select food_identity.record_ingredient_invoice(target_order,invoice_no,issued_on,kind,seller_tax_id,buyer_tax_id,classification,supply_place,seller_location,buyer_location,cgst,sgst,igst,other_tax,source_ref)$$;
create function public.acknowledge_ingredient_invoice(target_order uuid) returns void language sql set search_path='' as $$select food_identity.acknowledge_ingredient_invoice(target_order)$$;
revoke all on function public.record_ingredient_invoice(uuid,text,date,text,text,text,text,text,text,text,numeric,numeric,numeric,numeric,text),food_identity.record_ingredient_invoice(uuid,text,date,text,text,text,text,text,text,text,numeric,numeric,numeric,numeric,text),public.acknowledge_ingredient_invoice(uuid),food_identity.acknowledge_ingredient_invoice(uuid) from public,anon,authenticated;
grant execute on function public.record_ingredient_invoice(uuid,text,date,text,text,text,text,text,text,text,numeric,numeric,numeric,numeric,text),food_identity.record_ingredient_invoice(uuid,text,date,text,text,text,text,text,text,text,numeric,numeric,numeric,numeric,text),public.acknowledge_ingredient_invoice(uuid),food_identity.acknowledge_ingredient_invoice(uuid) to authenticated;
