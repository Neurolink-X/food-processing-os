-- Structured cross-border commercial intent, not export clearance or a shipment booking.
create table public.export_quote_versions (
 enquiry_id uuid not null references public.harvest_enquiries(id),
 revision integer not null check(revision>0),
 currency text not null check(currency in('INR','USD','EUR','GBP','AED')),
 item_price_per_kg numeric(14,4) not null check(item_price_per_kg>0),
 quantity_kg numeric(12,3) not null check(quantity_kg>0),
 freight numeric(14,2) not null check(freight>=0),
 insurance numeric(14,2) not null check(insurance>=0),
 other_charges numeric(14,2) not null check(other_charges>=0),
 total numeric(25,2) generated always as (round(item_price_per_kg*quantity_kg,2)+freight+insurance+other_charges) stored,
 trade_term text not null check(trade_term in('EXW','FCA','CPT','CIP','DAP','DPU','DDP','FAS','FOB','CFR','CIF')),
 named_place text not null check(char_length(btrim(named_place)) between 3 and 150),
 hs_reference text not null check(hs_reference ~ '^[0-9]{6}([0-9]{2})?$'),
 payment_terms text not null check(char_length(btrim(payment_terms)) between 5 and 1000),
 valid_until date not null check(isfinite(valid_until)),
 created_at timestamptz not null default now(),
 primary key(enquiry_id,revision)
);
create table public.export_quote_selections (
 enquiry_id uuid primary key references public.harvest_enquiries(id),
 revision integer not null, selected_by uuid not null references auth.users(id), selected_at timestamptz not null default now(),
 foreign key(enquiry_id,revision) references public.export_quote_versions(enquiry_id,revision)
);
create table public.export_document_references (
 id uuid primary key, enquiry_id uuid not null references public.export_quote_selections(enquiry_id),
 document_kind text not null check(document_kind in('commercial_invoice','packing_list','origin_certificate','phytosanitary','transport','insurance','other')),
 reference text not null check(char_length(btrim(reference)) between 3 and 150),
 issuer text not null check(char_length(btrim(issuer)) between 2 and 150),
 issued_on date not null check(isfinite(issued_on)),
 recorded_by uuid not null references auth.users(id), recorded_at timestamptz not null default now(),
 unique(enquiry_id,document_kind,reference)
);
alter table public.export_quote_versions enable row level security;
alter table public.export_quote_selections enable row level security;
alter table public.export_document_references enable row level security;
revoke all on public.export_quote_versions,public.export_quote_selections,public.export_document_references from public,anon,authenticated;
grant select on public.export_quote_versions,public.export_quote_selections,public.export_document_references to authenticated;
create policy export_quote_participant on public.export_quote_versions for select to authenticated using(exists(select 1 from public.harvest_enquiries e where e.id=enquiry_id));
create policy export_selection_participant on public.export_quote_selections for select to authenticated using(exists(select 1 from public.harvest_enquiries e where e.id=enquiry_id));
create policy export_reference_participant on public.export_document_references for select to authenticated using(exists(select 1 from public.harvest_enquiries e where e.id=enquiry_id));
create function food_identity.quote_export(target uuid,expected_revision integer,quote_currency text,price numeric,freight_amount numeric,insurance_amount numeric,other_amount numeric,term text,place text,hs text,payment text,validity date)
returns integer language plpgsql security definer set search_path='' as $$
declare e public.harvest_enquiries%rowtype; q public.export_quote_versions%rowtype; actor uuid; latest integer;
begin
 select * into e from public.harvest_enquiries where id=target;
 actor:=food_identity.require_team_role(e.supplier_id,array['owner','manager']);
 perform 1 from public.organisations where id in(e.buyer_id,e.supplier_id) order by id for update;
 select * into e from public.harvest_enquiries where id=target for update;
 perform food_identity.require_team_role(e.supplier_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=e.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501'; end if;
 if e.destination_country='IN' or e.closed_at is not null or exists(select 1 from public.export_quote_selections where enquiry_id=target) or not food_identity.harvest_supplier_eligible(e.supplier_id) then raise exception 'Open eligible export enquiry required' using errcode='55000'; end if;
 if expected_revision is null or expected_revision<0 or price is null or price<=0 or price>=10000000000 or price<>round(price,4) or validity is null or not isfinite(validity) or validity<(now() at time zone 'Asia/Kolkata')::date or validity>e.required_by or exists(select 1 from unnest(array[freight_amount,insurance_amount,other_amount]) v where v is null or v<0 or v>=1000000000000 or v<>round(v,2)) then raise exception 'Invalid quotation amounts or validity' using errcode='22023'; end if;
 select * into q from public.export_quote_versions where enquiry_id=target order by revision desc limit 1;
 latest:=coalesce(q.revision,0);
 if latest=expected_revision+1 and q.currency=quote_currency and q.item_price_per_kg=price and q.freight=freight_amount and q.insurance=insurance_amount and q.other_charges=other_amount and q.trade_term=term and q.named_place=btrim(place) and q.hs_reference=hs and q.payment_terms=btrim(payment) and q.valid_until=validity then return latest; end if;
 if latest<>expected_revision then raise exception 'Reload current quotation' using errcode='55000'; end if;
 insert into public.export_quote_versions(enquiry_id,revision,currency,item_price_per_kg,quantity_kg,freight,insurance,other_charges,trade_term,named_place,hs_reference,payment_terms,valid_until)
 values(target,latest+1,quote_currency,price,e.requested_kg,freight_amount,insurance_amount,other_amount,term,btrim(place),hs,btrim(payment),validity);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(e.supplier_id,actor,'export.quote_recorded');
 return latest+1;
end $$;
create function food_identity.select_export_quote(target uuid,chosen integer)
returns void language plpgsql security definer set search_path='' as $$
declare e public.harvest_enquiries%rowtype; q public.export_quote_versions%rowtype; actor uuid; selected integer;
begin
 select * into e from public.harvest_enquiries where id=target;
 actor:=food_identity.require_team_role(e.buyer_id,array['owner']);
 perform 1 from public.organisations where id in(e.buyer_id,e.supplier_id) order by id for update;
 select * into e from public.harvest_enquiries where id=target for update;
 perform food_identity.require_team_role(e.buyer_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=e.supplier_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501'; end if;
 select revision into selected from public.export_quote_selections where enquiry_id=target;
 if found then
 if selected=chosen then return; end if;
 raise exception 'Quote already selected' using errcode='55000'; end if;
 select * into q from public.export_quote_versions where enquiry_id=target order by revision desc limit 1;
 if not found or e.destination_country='IN' or e.closed_at is not null or chosen is distinct from q.revision or q.valid_until<(now() at time zone 'Asia/Kolkata')::date or e.required_by<(now() at time zone 'Asia/Kolkata')::date or not food_identity.harvest_supplier_eligible(e.supplier_id) then raise exception 'Current valid export quote required' using errcode='55000'; end if;
 insert into public.export_quote_selections(enquiry_id,revision,selected_by) values(target,chosen,actor);
 update public.harvest_enquiries set closed_at=now() where id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(e.buyer_id,actor,'export.quote_selected');
end $$;
create function food_identity.record_export_reference(document_key uuid,target uuid,kind text,document_reference text,document_issuer text,issue_date date)
returns uuid language plpgsql security definer set search_path='' as $$
declare e public.harvest_enquiries%rowtype; actor uuid; existing public.export_document_references%rowtype;
begin
 select * into e from public.harvest_enquiries where id=target;
 actor:=food_identity.require_team_role(e.supplier_id,array['owner','manager']);
 perform 1 from public.organisations where id=e.supplier_id for update;
 perform food_identity.require_team_role(e.supplier_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=e.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501'; end if;
 if not exists(select 1 from public.export_quote_selections where enquiry_id=target) then raise exception 'Selected quote required' using errcode='55000'; end if;
 if document_key is null or issue_date is null or not isfinite(issue_date) or issue_date>(now() at time zone 'Asia/Kolkata')::date then raise exception 'Actual issued reference required' using errcode='22023'; end if;
 select * into existing from public.export_document_references where id=document_key;
 if found then
 if existing.enquiry_id=target and existing.document_kind=kind and existing.reference=btrim(document_reference) and existing.issuer=btrim(document_issuer) and existing.issued_on=issue_date then return document_key; end if;
 raise exception 'Reference key unavailable' using errcode='22023'; end if;
 insert into public.export_document_references(id,enquiry_id,document_kind,reference,issuer,issued_on,recorded_by) values(document_key,target,kind,btrim(document_reference),btrim(document_issuer),issue_date,actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(e.supplier_id,actor,'export.reference_recorded');
 return document_key;
end $$;
create function public.quote_export(target uuid,expected_revision integer,quote_currency text,price numeric,freight_amount numeric,insurance_amount numeric,other_amount numeric,term text,place text,hs text,payment text,validity date) returns integer language sql set search_path='' as $$select food_identity.quote_export(target,expected_revision,quote_currency,price,freight_amount,insurance_amount,other_amount,term,place,hs,payment,validity)$$;
create function public.select_export_quote(target uuid,chosen integer) returns void language sql set search_path='' as $$select food_identity.select_export_quote(target,chosen)$$;
create function public.record_export_reference(document_key uuid,target uuid,kind text,document_reference text,document_issuer text,issue_date date) returns uuid language sql set search_path='' as $$select food_identity.record_export_reference(document_key,target,kind,document_reference,document_issuer,issue_date)$$;
revoke all on function public.quote_export(uuid,integer,text,numeric,numeric,numeric,numeric,text,text,text,text,date),food_identity.quote_export(uuid,integer,text,numeric,numeric,numeric,numeric,text,text,text,text,date),public.select_export_quote(uuid,integer),food_identity.select_export_quote(uuid,integer),public.record_export_reference(uuid,uuid,text,text,text,date),food_identity.record_export_reference(uuid,uuid,text,text,text,date) from public,anon,authenticated;
grant execute on function public.quote_export(uuid,integer,text,numeric,numeric,numeric,numeric,text,text,text,text,date),food_identity.quote_export(uuid,integer,text,numeric,numeric,numeric,numeric,text,text,text,text,date),public.select_export_quote(uuid,integer),food_identity.select_export_quote(uuid,integer),public.record_export_reference(uuid,uuid,text,text,text,date),food_identity.record_export_reference(uuid,uuid,text,text,text,date) to authenticated;
