-- Targeted manufacturing and private-label requirements, versioned quotes and buyer selection.
create table public.manufacturing_projects (
 id uuid primary key, buyer_id uuid not null references public.organisations(id),
 manufacturer_id uuid not null references public.organisations(id),
 kind text not null check(kind in ('contract','private_label')),
 product text not null check(char_length(btrim(product)) between 2 and 120),
 quantity_kg numeric(12,3) not null check(quantity_kg>0),
 packaging text not null check(char_length(btrim(packaging)) between 3 and 500),
 requirements text not null check(char_length(btrim(requirements)) between 5 and 2000),
 needed_by date not null check(isfinite(needed_by)),
 status text not null default 'open' check(status in ('open','selected','closed')),
 selected_revision integer,
 created_at timestamptz not null default now(),
 check(buyer_id<>manufacturer_id), check((status='selected')=(selected_revision is not null))
);
create index manufacturing_buyer_idx on public.manufacturing_projects(buyer_id,created_at desc);
create index manufacturing_supplier_idx on public.manufacturing_projects(manufacturer_id,created_at desc);
create table public.manufacturing_quotes (
 project_id uuid not null references public.manufacturing_projects(id),
 revision integer not null check(revision>0),
 production_cost numeric(14,2) not null check(production_cost>0),
 setup_cost numeric(14,2) not null check(setup_cost>=0),
 packaging_cost numeric(14,2) not null check(packaging_cost>=0),
 freight_cost numeric(14,2) not null check(freight_cost>=0),
 tax_cost numeric(14,2) not null check(tax_cost>=0),
 total numeric(16,2) generated always as (production_cost+setup_cost+packaging_cost+freight_cost+tax_cost) stored,
 lead_days integer not null check(lead_days between 1 and 730),
 valid_until date not null check(isfinite(valid_until)),
 terms text not null check(char_length(btrim(terms)) between 5 and 2000),
 created_at timestamptz not null default now(),
 primary key(project_id,revision)
);
alter table public.manufacturing_projects add foreign key(id,selected_revision) references public.manufacturing_quotes(project_id,revision);
alter table public.manufacturing_projects enable row level security;
alter table public.manufacturing_quotes enable row level security;
revoke all on public.manufacturing_projects,public.manufacturing_quotes from public,anon,authenticated;
grant select on public.manufacturing_projects,public.manufacturing_quotes to authenticated;
create policy manufacturing_project_read on public.manufacturing_projects for select to authenticated using (
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.user_id=(select auth.uid()) and m.organisation_id in(buyer_id,manufacturer_id))
);
create policy manufacturing_quote_read on public.manufacturing_quotes for select to authenticated using (
 exists(select 1 from public.manufacturing_projects p where p.id=project_id)
);
create function food_identity.manufacturer_directory()
returns table(id uuid,name text,city text,region text) language sql stable security definer set search_path='' as $$
 select p.organisation_id,p.legal_name,p.city,p.region from public.organisation_business_profiles p
 where p.business_type='manufacturer' and food_identity.supplier_is_eligible(p.organisation_id)
 order by p.legal_name,p.organisation_id limit 100
$$;
create function food_identity.request_manufacturing(project_key uuid,buyer uuid,maker uuid,project_kind text,product_name text,qty numeric,pack text,details text,needed date)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; existing public.manufacturing_projects%rowtype;
begin
 actor:=food_identity.require_team_role(buyer,array['owner','manager']);
 if project_key is null or maker is null or buyer=maker or project_kind is null or project_kind not in('contract','private_label')
 or qty is null or qty<=0 or qty>=1000000000 or qty<>round(qty,3) or needed is null or not isfinite(needed) then
 raise exception 'Invalid manufacturing request' using errcode='22023'; end if;
 perform 1 from public.organisations where id in(buyer,maker) order by id for update;
 perform food_identity.require_team_role(buyer,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=maker and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501'; end if;
 select * into existing from public.manufacturing_projects where id=project_key;
 if found then
 if existing.buyer_id=buyer and existing.manufacturer_id=maker and existing.kind=project_kind and existing.product=btrim(product_name) and existing.quantity_kg=qty and existing.packaging=btrim(pack) and existing.requirements=btrim(details) and existing.needed_by=needed then return project_key; end if;
 raise exception 'Request key unavailable' using errcode='22023'; end if;
 if needed<(now() at time zone 'Asia/Kolkata')::date or not exists(select 1 from public.organisation_business_profiles where organisation_id=maker and business_type='manufacturer') or not food_identity.supplier_is_eligible(maker) then raise exception 'Eligible manufacturer and valid date required' using errcode='55000'; end if;
 insert into public.manufacturing_projects(id,buyer_id,manufacturer_id,kind,product,quantity_kg,packaging,requirements,needed_by) values(project_key,buyer,maker,project_kind,btrim(product_name),qty,btrim(pack),btrim(details),needed);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(buyer,actor,'manufacturing.request_created');
 return project_key;
end $$;
create function food_identity.quote_manufacturing(target uuid,expected_revision integer,production numeric,setup numeric,pack numeric,freight numeric,tax numeric,days integer,validity date,quote_terms text)
returns integer language plpgsql security definer set search_path='' as $$
declare p public.manufacturing_projects%rowtype; actor uuid; latest integer; previous public.manufacturing_quotes%rowtype;
begin
 select * into p from public.manufacturing_projects where id=target;
 actor:=food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 perform 1 from public.organisations where id=p.manufacturer_id for update;
 select * into p from public.manufacturing_projects where id=target for update;
 perform food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent manufacturer required' using errcode='42501'; end if;
 if p.status<>'open' or not food_identity.supplier_is_eligible(p.manufacturer_id) or not exists(select 1 from public.organisation_business_profiles where organisation_id=p.manufacturer_id and business_type='manufacturer') then raise exception 'Project unavailable' using errcode='55000'; end if;
 if expected_revision is null or expected_revision<0 or validity is null or not isfinite(validity) or validity<(now() at time zone 'Asia/Kolkata')::date or days is null or days not between 1 and 730
 or exists(select 1 from unnest(array[production,setup,pack,freight,tax]) v where v is null or v<0 or v>=1000000000000 or v<>round(v,2)) or production<=0 then raise exception 'Invalid quote' using errcode='22023'; end if;
 select * into previous from public.manufacturing_quotes where project_id=target order by revision desc limit 1;
 latest:=coalesce(previous.revision,0);
 if latest=expected_revision+1 and previous.production_cost=production and previous.setup_cost=setup and previous.packaging_cost=pack and previous.freight_cost=freight and previous.tax_cost=tax and previous.lead_days=days and previous.valid_until=validity and previous.terms=btrim(quote_terms) then return latest; end if;
 if latest<>expected_revision then raise exception 'Reload latest revision' using errcode='55000'; end if;
 insert into public.manufacturing_quotes(project_id,revision,production_cost,setup_cost,packaging_cost,freight_cost,tax_cost,lead_days,valid_until,terms) values(target,latest+1,production,setup,pack,freight,tax,days,validity,btrim(quote_terms));
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.manufacturer_id,actor,'manufacturing.quote_recorded');
 return latest+1;
end $$;
create function food_identity.decide_manufacturing(target uuid,chosen integer)
returns void language plpgsql security definer set search_path='' as $$
declare p public.manufacturing_projects%rowtype; actor uuid; q public.manufacturing_quotes%rowtype;
begin
 select * into p from public.manufacturing_projects where id=target;
 actor:=food_identity.require_team_role(p.buyer_id,array['owner']);
 perform 1 from public.organisations where id in(p.buyer_id,p.manufacturer_id) order by id for update;
 select * into p from public.manufacturing_projects where id=target for update;
 perform food_identity.require_team_role(p.buyer_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.manufacturer_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501'; end if;
 if (p.status='selected' and p.selected_revision=chosen) or (p.status='closed' and chosen is null) then return; end if;
 if p.status<>'open' then raise exception 'Project already decided' using errcode='55000'; end if;
 if chosen is not null then
 select * into q from public.manufacturing_quotes where project_id=target order by revision desc limit 1;
 if not found or q.revision<>chosen or q.valid_until<(now() at time zone 'Asia/Kolkata')::date or p.needed_by<(now() at time zone 'Asia/Kolkata')::date or not food_identity.supplier_is_eligible(p.manufacturer_id) or not exists(select 1 from public.organisation_business_profiles where organisation_id=p.manufacturer_id and business_type='manufacturer') then raise exception 'Current eligible quote required' using errcode='55000'; end if;
 end if;
 update public.manufacturing_projects set status=case when chosen is null then 'closed' else 'selected' end,selected_revision=chosen where id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,case when chosen is null then 'manufacturing.request_closed' else 'manufacturing.quote_selected' end);
end $$;
create function public.manufacturer_directory() returns table(id uuid,name text,city text,region text) language sql stable set search_path='' as $$select * from food_identity.manufacturer_directory()$$;
create function public.request_manufacturing(project_key uuid,buyer uuid,maker uuid,project_kind text,product_name text,qty numeric,pack text,details text,needed date) returns uuid language sql set search_path='' as $$select food_identity.request_manufacturing(project_key,buyer,maker,project_kind,product_name,qty,pack,details,needed)$$;
create function public.quote_manufacturing(target uuid,expected_revision integer,production numeric,setup numeric,pack numeric,freight numeric,tax numeric,days integer,validity date,quote_terms text) returns integer language sql set search_path='' as $$select food_identity.quote_manufacturing(target,expected_revision,production,setup,pack,freight,tax,days,validity,quote_terms)$$;
create function public.decide_manufacturing(target uuid,chosen integer) returns void language sql set search_path='' as $$select food_identity.decide_manufacturing(target,chosen)$$;
revoke all on function public.manufacturer_directory(),food_identity.manufacturer_directory(),public.request_manufacturing(uuid,uuid,uuid,text,text,numeric,text,text,date),food_identity.request_manufacturing(uuid,uuid,uuid,text,text,numeric,text,text,date),public.quote_manufacturing(uuid,integer,numeric,numeric,numeric,numeric,numeric,integer,date,text),food_identity.quote_manufacturing(uuid,integer,numeric,numeric,numeric,numeric,numeric,integer,date,text),public.decide_manufacturing(uuid,integer),food_identity.decide_manufacturing(uuid,integer) from public,anon,authenticated;
grant execute on function public.manufacturer_directory(),food_identity.manufacturer_directory() to anon,authenticated;
grant execute on function public.request_manufacturing(uuid,uuid,uuid,text,text,numeric,text,text,date),food_identity.request_manufacturing(uuid,uuid,uuid,text,text,numeric,text,text,date),public.quote_manufacturing(uuid,integer,numeric,numeric,numeric,numeric,numeric,integer,date,text),food_identity.quote_manufacturing(uuid,integer,numeric,numeric,numeric,numeric,numeric,integer,date,text),public.decide_manufacturing(uuid,integer),food_identity.decide_manufacturing(uuid,integer) to authenticated;
