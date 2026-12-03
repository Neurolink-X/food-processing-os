-- Supplier-authorised fixed-price domestic offers; shared order and stock ledger.
create table public.direct_food_offers(
 id uuid primary key default gen_random_uuid(),listing_id uuid not null references public.ingredient_listings(id),
 channel text not null check(channel in('b2c','d2c')),
 pack_kg numeric(12,3) not null check(pack_kg>0),
 unit_price numeric(12,2) not null check(unit_price>0),
 tax_per_pack numeric(12,2) not null check(tax_per_pack>=0),
 freight numeric(12,2) not null check(freight>=0),
 city text not null check(char_length(city) between 2 and 80),
 lead_days integer not null check(lead_days between 1 and 30),
 terms text not null check(char_length(terms) between 5 and 1000),
 revision integer not null default 1,active boolean not null default true,
 updated_by uuid not null references auth.users(id),updated_at timestamptz not null default now(),
 unique(listing_id,channel,pack_kg,city)
);
alter table public.direct_food_offers enable row level security;
revoke all on public.direct_food_offers from public,anon,authenticated;
grant select on public.direct_food_offers to authenticated;
create policy direct_offer_owner on public.direct_food_offers for select to authenticated using(exists(select 1 from public.ingredient_listings l where l.id=listing_id));
alter table public.ingredient_rfqs add column direct_offer_id uuid references public.direct_food_offers(id),add column direct_offer_revision integer,add column direct_pack_count integer;
alter table public.ingredient_rfqs add constraint direct_order_snapshot check((direct_offer_id is null and direct_offer_revision is null and direct_pack_count is null) or (direct_offer_id is not null and direct_offer_revision>0 and direct_pack_count between 1 and 100));
create or replace function food_identity.mode_capabilities(mode_key text) returns text[] language sql immutable set search_path='' as $$
 select case mode_key
 when 'multipurpose' then array['ingredient_rfq','agriculture','trade','contract','private_label','laboratory','packaging','b2c','d2c']
 when 'b2c' then array['b2c'] when 'd2c' then array['d2c']
 when 'ingredients' then array['ingredient_rfq'] when 'wholesale' then array['ingredient_rfq']
 when 'agriculture' then array['agriculture'] when 'trade' then array['trade']
 when 'manufacturing' then array['ingredient_rfq','contract','private_label','laboratory','packaging']
 when 'contract' then array['contract'] when 'private_label' then array['private_label','packaging']
 when 'packaging' then array['packaging'] else array[]::text[] end
$$;
create or replace function food_identity.enforce_new_commercial_mode() returns trigger language plpgsql security definer set search_path='' as $$
declare current_mode text;capability text;
begin
 if TG_TABLE_NAME='ingredient_rfqs' then
  capability:='ingredient_rfq';
  if new.direct_offer_id is not null then select channel into capability from public.direct_food_offers where id=new.direct_offer_id;end if;
 elsif TG_TABLE_NAME='harvest_enquiries' then capability:=case when new.destination_country='IN' then 'agriculture' else 'trade' end;
 elsif TG_TABLE_NAME in('manufacturing_projects','industry_service_requests') then capability:=new.kind;
 else raise exception 'Unknown commercial entry point' using errcode='55000';end if;
 select mode into current_mode from food_identity.business_mode_state where singleton for share;
 if current_mode is null or capability is null or not(capability=any(food_identity.mode_capabilities(current_mode))) then raise exception 'New requests are disabled in the active business mode' using errcode='55000';end if;
 return new;
end $$;
create function food_identity.save_direct_offer(listing uuid,channel_key text,weight numeric,price numeric,tax numeric,delivery_fee numeric,destination text,days integer,conditions text,enabled boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare l public.ingredient_listings%rowtype;actor uuid;result uuid;kind text;
begin
 select * into l from public.ingredient_listings where id=listing;
 actor:=food_identity.require_team_role(l.organisation_id,array['owner']);
 perform 1 from public.organisations where id=l.organisation_id for update;
 perform food_identity.require_team_role(l.organisation_id,array['owner']);
 select business_type into kind from public.organisation_business_profiles where organisation_id=l.organisation_id;
 if channel_key is null or channel_key not in('b2c','d2c') or (channel_key='d2c' and kind is distinct from 'manufacturer') or enabled is null
 or weight is null or weight<=0 or weight>=1e7 or weight<>round(weight,3)
 or price is null or price<=0 or price>=1e10 or price<>round(price,2)
 or tax is null or tax<0 or tax>=1e8 or tax<>round(tax,2)
 or delivery_fee is null or delivery_fee<0 or delivery_fee>=1e10 or delivery_fee<>round(delivery_fee,2)
 or round(weight*price,2)<=0 or days is null or days not between 1 and 30
 or destination is null or char_length(btrim(destination)) not between 2 and 80 or conditions is null or char_length(btrim(conditions)) not between 5 and 1000
 then raise exception 'Invalid fixed-price offer' using errcode='22023';end if;
 if enabled and (not l.published or not food_identity.supplier_is_eligible(l.organisation_id)) then raise exception 'Eligible published listing required' using errcode='55000';end if;
 insert into public.direct_food_offers(listing_id,channel,pack_kg,unit_price,tax_per_pack,freight,city,lead_days,terms,active,updated_by)
 values(listing,channel_key,weight,price,tax,delivery_fee,lower(btrim(destination)),days,btrim(conditions),enabled,actor)
 on conflict(listing_id,channel,pack_kg,city) do update set unit_price=excluded.unit_price,tax_per_pack=excluded.tax_per_pack,freight=excluded.freight,lead_days=excluded.lead_days,terms=excluded.terms,active=excluded.active,updated_by=excluded.updated_by,updated_at=now(),revision=direct_food_offers.revision+1 returning id into result;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(l.organisation_id,actor,'ingredient.direct_offer_saved');
 return result;
end $$;
create function food_identity.direct_offer_directory(page_number integer) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from(
 select d.id,d.channel,d.pack_kg,d.unit_price::text,d.tax_per_pack::text,d.freight::text,d.city,d.lead_days,d.terms,d.revision,l.name,p.legal_name as supplier_name,
 round(d.pack_kg*d.unit_price,2)::text as pack_price
 from public.direct_food_offers d join public.ingredient_listings l on l.id=d.listing_id join public.organisation_business_profiles p on p.organisation_id=l.organisation_id
 cross join food_identity.business_mode_state m
 where d.active and l.published and food_identity.supplier_is_eligible(l.organisation_id) and d.channel=any(food_identity.mode_capabilities(m.mode)) and (d.channel<>'d2c' or p.business_type='manufacturer')
 order by l.name,d.id limit 21 offset (least(greatest(coalesce(page_number,1),1),1000)-1)*20)x
$$;
create function food_identity.checkout_direct_offer(buyer uuid,offer uuid,expected_revision integer,pack_count integer,expected_total numeric,request_key uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare d public.direct_food_offers%rowtype;l public.ingredient_listings%rowtype;prior public.ingredient_rfqs%rowtype;actor uuid;total numeric;quantity numeric;tax numeric;needed date;order_key uuid;reservation uuid;remaining numeric;taken numeric;candidate record;today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 actor:=food_identity.require_team_role(buyer,array['owner']);
 if request_key is null or pack_count is null or pack_count not between 1 and 100 or expected_revision is null or expected_total is null then raise exception 'Invalid checkout' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('direct-checkout:'||request_key::text,0));
 select * into prior from public.ingredient_rfqs where id=request_key;
 if found then
  select id into order_key from public.ingredient_purchase_orders where rfq_id=request_key and landed_total_inr=expected_total;
  if prior.buyer_id=buyer and prior.direct_offer_id=offer and prior.direct_offer_revision=expected_revision and prior.direct_pack_count=pack_count and order_key is not null then return request_key;end if;
  raise exception 'Checkout key unavailable' using errcode='22023';end if;
 select * into d from public.direct_food_offers where id=offer;
 select * into l from public.ingredient_listings where id=d.listing_id;
 if l.id is null or l.organisation_id=buyer then raise exception 'Offer unavailable' using errcode='55000';end if;
 perform 1 from public.organisations where id in(buyer,l.organisation_id) order by id for update;
 perform food_identity.require_team_role(buyer,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=l.organisation_id and user_id=actor) then raise exception 'Independent customer required' using errcode='42501';end if;
 select * into d from public.direct_food_offers where id=offer;
 select * into l from public.ingredient_listings where id=d.listing_id;
 if not d.active or d.revision<>expected_revision or not l.published or not food_identity.supplier_is_eligible(l.organisation_id) or (d.channel='d2c' and not exists(select 1 from public.organisation_business_profiles where organisation_id=l.organisation_id and business_type='manufacturer')) then raise exception 'Reload current eligible offer' using errcode='55000';end if;
 quantity:=d.pack_kg*pack_count;tax:=d.tax_per_pack*pack_count;total:=round(quantity*d.unit_price,2)+tax+d.freight;needed:=today+d.lead_days;
 if total is distinct from expected_total or quantity>=1e9 or tax>=1e10 then raise exception 'Price changed; confirm exact total' using errcode='22023';end if;
 insert into public.ingredient_rfqs(id,buyer_id,supplier_id,listing_id,ingredient_name,quantity_kg,delivery_city,needed_by,requirements,supplier_name,direct_offer_id,direct_offer_revision,direct_pack_count)
 select request_key,buyer,l.organisation_id,l.id,l.name,quantity,d.city,needed,'Fixed-price '||d.channel||' order: '||pack_count||' pack(s)',p.legal_name,d.id,d.revision,pack_count from public.organisation_business_profiles p where p.organisation_id=l.organisation_id;
 insert into public.ingredient_quote_revisions(rfq_id,revision,item_price_inr_per_kg,freight_inr,tax_inr,landed_total_inr,valid_through,terms)
 values(request_key,1,d.unit_price,d.freight,tax,total,today,d.terms);
 perform food_identity.finish_ingredient_request(request_key,1);
 select id into order_key from public.ingredient_purchase_orders where rfq_id=request_key;
 -- Same organisation lock and lot availability formula as wholesale reservations.
 insert into public.ingredient_stock_reservations(order_id) values(order_key) returning id into reservation;
 remaining:=quantity;
 for candidate in select lot.id,lot.batch_reference,lot.best_before,lot.quantity_kg-lot.processed_kg-coalesce((select sum(a.quantity_kg) from public.ingredient_stock_allocations a join public.ingredient_stock_reservations r on r.id=a.reservation_id where a.lot_id=lot.id and r.released_at is null),0) as free_kg
 from public.ingredient_stock_lots lot where lot.listing_id=l.id and lot.status='available' and lot.best_before>=needed and not exists(select 1 from public.ingredient_recalled_lots x where x.lot_id=lot.id) order by lot.best_before,lot.id
 loop
  if candidate.free_kg<=0 then continue;end if;
  taken:=least(remaining,candidate.free_kg);
  insert into public.ingredient_stock_allocations(reservation_id,lot_id,batch_reference,best_before,quantity_kg) values(reservation,candidate.id,candidate.batch_reference,candidate.best_before,taken);
  remaining:=remaining-taken;exit when remaining=0;
 end loop;
 if remaining>0 then raise exception 'Insufficient eligible stock' using errcode='55000';end if;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(buyer,actor,'ingredient.direct_checkout'),(l.organisation_id,actor,'ingredient.direct_checkout');
 return request_key;
end $$;
create function public.save_direct_offer(listing uuid,channel_key text,weight numeric,price numeric,tax numeric,delivery_fee numeric,destination text,days integer,conditions text,enabled boolean) returns uuid language sql set search_path='' as $$select food_identity.save_direct_offer(listing,channel_key,weight,price,tax,delivery_fee,destination,days,conditions,enabled)$$;
create function public.direct_offer_directory(page_number integer) returns jsonb language sql stable set search_path='' as $$select food_identity.direct_offer_directory(page_number)$$;
create function public.checkout_direct_offer(buyer uuid,offer uuid,expected_revision integer,pack_count integer,expected_total numeric,request_key uuid) returns uuid language sql set search_path='' as $$select food_identity.checkout_direct_offer(buyer,offer,expected_revision,pack_count,expected_total,request_key)$$;
revoke all on function public.save_direct_offer(uuid,text,numeric,numeric,numeric,numeric,text,integer,text,boolean),food_identity.save_direct_offer(uuid,text,numeric,numeric,numeric,numeric,text,integer,text,boolean),public.direct_offer_directory(integer),food_identity.direct_offer_directory(integer),public.checkout_direct_offer(uuid,uuid,integer,integer,numeric,uuid),food_identity.checkout_direct_offer(uuid,uuid,integer,integer,numeric,uuid) from public,anon,authenticated;
grant execute on function public.save_direct_offer(uuid,text,numeric,numeric,numeric,numeric,text,integer,text,boolean),food_identity.save_direct_offer(uuid,text,numeric,numeric,numeric,numeric,text,integer,text,boolean),public.checkout_direct_offer(uuid,uuid,integer,integer,numeric,uuid),food_identity.checkout_direct_offer(uuid,uuid,integer,integer,numeric,uuid) to authenticated;
grant execute on function public.direct_offer_directory(integer),food_identity.direct_offer_directory(integer) to anon,authenticated;
