-- Category-level typed specification definitions and supplier-declared offer details.
create table public.ingredient_attribute_definitions(
 id uuid primary key default gen_random_uuid(),category_id uuid not null references public.ingredient_categories(id),
 code text not null check(code~'^[a-z][a-z0-9_]{1,39}$'),
 label_en text not null check(char_length(label_en) between 2 and 100),
 label_hi text not null check(char_length(label_hi) between 2 and 100),
 kind text not null check(kind in('text','number','boolean')),
 unit text check(unit is null or char_length(unit) between 1 and 30),
 created_by uuid not null references auth.users(id),
 unique(category_id,code),check(kind='number' or unit is null)
);
create table public.ingredient_offer_attributes(
 listing_id uuid not null references public.ingredient_listings(id),attribute_id uuid not null references public.ingredient_attribute_definitions(id),
 value jsonb not null,updated_by uuid not null references auth.users(id),updated_at timestamptz not null default now(),
 primary key(listing_id,attribute_id)
);
create table public.ingredient_offer_packages(
 id uuid primary key default gen_random_uuid(),listing_id uuid not null references public.ingredient_listings(id),
 sku text not null check(sku~'^[A-Z0-9][A-Z0-9_-]{1,49}$'),
 material text not null check(char_length(material) between 2 and 120),
 weight_kg numeric(12,3) not null check(weight_kg>0),
 active boolean not null default true,created_by uuid not null references auth.users(id),
 unique(listing_id,sku)
);
create table public.ingredient_offer_price_tiers(
 listing_id uuid not null references public.ingredient_listings(id),
 minimum_kg numeric(12,3) not null check(minimum_kg>0),
 price_inr_per_kg numeric(12,2) not null check(price_inr_per_kg>0),
 updated_by uuid not null references auth.users(id),updated_at timestamptz not null default now(),
 primary key(listing_id,minimum_kg)
);
alter table public.ingredient_attribute_definitions enable row level security;
alter table public.ingredient_offer_attributes enable row level security;
alter table public.ingredient_offer_packages enable row level security;
alter table public.ingredient_offer_price_tiers enable row level security;
revoke all on public.ingredient_attribute_definitions,public.ingredient_offer_attributes,public.ingredient_offer_packages,public.ingredient_offer_price_tiers from public,anon,authenticated;
grant select on public.ingredient_attribute_definitions,public.ingredient_offer_attributes,public.ingredient_offer_packages,public.ingredient_offer_price_tiers to authenticated;
create policy attribute_def_verified on public.ingredient_attribute_definitions for select to authenticated using((select food_identity.verified_actor_email()) is not null);
create policy attribute_offer_owner on public.ingredient_offer_attributes for select to authenticated using(exists(select 1 from public.ingredient_listings l where l.id=listing_id));
create policy package_offer_owner on public.ingredient_offer_packages for select to authenticated using(exists(select 1 from public.ingredient_listings l where l.id=listing_id));
create policy tier_offer_owner on public.ingredient_offer_price_tiers for select to authenticated using(exists(select 1 from public.ingredient_listings l where l.id=listing_id));
create function food_identity.create_catalog_attribute(category uuid,attribute_code text,english text,hindi text,value_kind text,unit_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not food_identity.is_business_reviewer() then raise exception 'Catalog reviewer required' using errcode='42501';end if;
 insert into public.ingredient_attribute_definitions(category_id,code,label_en,label_hi,kind,unit,created_by)
 values(category,btrim(attribute_code),btrim(english),btrim(hindi),value_kind,nullif(btrim(unit_name),''),auth.uid()) returning id into result;
 return result;
end $$;
create function food_identity.catalog_editor(target_listing uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare org uuid;actor uuid;
begin
 select organisation_id into org from public.ingredient_listings where id=target_listing;
 actor:=food_identity.require_team_role(org,array['owner','manager']);
 perform 1 from public.organisations where id=org for update;
 return food_identity.require_team_role(org,array['owner','manager']);
end $$;
revoke all on function food_identity.catalog_editor(uuid) from public,anon,authenticated;
create function food_identity.set_offer_attribute(target_listing uuid,attribute uuid,attribute_value jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid;definition public.ingredient_attribute_definitions%rowtype;org uuid;
begin
 actor:=food_identity.catalog_editor(target_listing);
 select d.* into definition from public.ingredient_attribute_definitions d join public.master_ingredients m on m.category_id=d.category_id join public.ingredient_listings l on l.master_ingredient_id=m.id where l.id=target_listing and d.id=attribute;
 if not found then raise exception 'Attribute does not belong to listing category' using errcode='22023';end if;
 if attribute_value is null then delete from public.ingredient_offer_attributes where listing_id=target_listing and attribute_id=attribute;
 else
 if jsonb_typeof(attribute_value) is distinct from (case definition.kind when 'text' then 'string' else definition.kind end) or length(attribute_value::text)>1002 or (definition.kind='text' and char_length(btrim(attribute_value#>>'{}')) not between 1 and 1000) then raise exception 'Invalid typed attribute' using errcode='22023';end if;
 insert into public.ingredient_offer_attributes(listing_id,attribute_id,value,updated_by) values(target_listing,attribute,attribute_value,actor)
 on conflict(listing_id,attribute_id) do update set value=excluded.value,updated_by=excluded.updated_by,updated_at=now();
 end if;
 select organisation_id into org from public.ingredient_listings where id=target_listing;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'catalog.attribute_changed');
end $$;
create function food_identity.set_offer_package(target_listing uuid,package_sku text,pack_material text,net_weight numeric,weight_unit text,enabled boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid;weight numeric;result uuid;org uuid;
begin
 actor:=food_identity.catalog_editor(target_listing);
 if weight_unit is null or weight_unit not in('g','kg','t') or net_weight is null or net_weight<=0 or enabled is null then raise exception 'Valid mass unit required' using errcode='22023';end if;
 weight:=net_weight*case weight_unit when 'g' then 0.001 when 't' then 1000 else 1 end;
 if weight>=1e9 or weight<>round(weight,3) then raise exception 'Package mass must fit exact gram precision' using errcode='22023';end if;
 insert into public.ingredient_offer_packages(listing_id,sku,material,weight_kg,active,created_by)
 values(target_listing,upper(btrim(package_sku)),btrim(pack_material),weight,enabled,actor)
 on conflict(listing_id,sku) do update set material=excluded.material,weight_kg=excluded.weight_kg,active=excluded.active returning id into result;
 select organisation_id into org from public.ingredient_listings where id=target_listing;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'catalog.package_changed');
 return result;
end $$;
create function food_identity.set_offer_price_tier(target_listing uuid,threshold numeric,price numeric)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid;l public.ingredient_listings%rowtype;
begin
 actor:=food_identity.catalog_editor(target_listing);
 select * into l from public.ingredient_listings where id=target_listing;
 if threshold is null or threshold<l.minimum_kg or threshold>=1e9 or threshold<>round(threshold,3) then raise exception 'Tier must meet listing MOQ and gram precision' using errcode='22023';end if;
 if price is null then delete from public.ingredient_offer_price_tiers where listing_id=target_listing and minimum_kg=threshold;
 else
 if price<=0 or price>l.price_inr_per_kg or price<>round(price,2) or exists(select 1 from public.ingredient_offer_price_tiers t where t.listing_id=target_listing and ((t.minimum_kg<threshold and t.price_inr_per_kg<price) or (t.minimum_kg>threshold and t.price_inr_per_kg>price))) then raise exception 'Tier prices must be positive and non-increasing' using errcode='22023';end if;
 insert into public.ingredient_offer_price_tiers(listing_id,minimum_kg,price_inr_per_kg,updated_by) values(target_listing,threshold,price,actor)
 on conflict(listing_id,minimum_kg) do update set price_inr_per_kg=excluded.price_inr_per_kg,updated_by=excluded.updated_by,updated_at=now();
 end if;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(l.organisation_id,actor,'catalog.price_tier_changed');
end $$;
-- Public read surface exposes only eligible offers, never editor identities.
create function food_identity.public_offer_details(target_listing uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('attributes',coalesce((select jsonb_agg(jsonb_build_object('code',d.code,'label_en',d.label_en,'label_hi',d.label_hi,'unit',d.unit,'value',a.value) order by d.code) from public.ingredient_offer_attributes a join public.ingredient_attribute_definitions d on d.id=a.attribute_id where a.listing_id=l.id),'[]'::jsonb),
 'packages',coalesce((select jsonb_agg(jsonb_build_object('sku',p.sku,'material',p.material,'weight_kg',p.weight_kg) order by p.weight_kg,p.sku) from public.ingredient_offer_packages p where p.listing_id=l.id and p.active),'[]'::jsonb),
 'tiers',coalesce((select jsonb_agg(jsonb_build_object('minimum_kg',t.minimum_kg,'price_inr_per_kg',t.price_inr_per_kg) order by t.minimum_kg) from public.ingredient_offer_price_tiers t where t.listing_id=l.id),'[]'::jsonb))
 from public.ingredient_listings l where l.id=target_listing and l.published and food_identity.supplier_is_eligible(l.organisation_id)
$$;
create function public.create_catalog_attribute(category uuid,attribute_code text,english text,hindi text,value_kind text,unit_name text) returns uuid language sql set search_path='' as $$select food_identity.create_catalog_attribute(category,attribute_code,english,hindi,value_kind,unit_name)$$;
create function public.set_offer_attribute(target_listing uuid,attribute uuid,attribute_value jsonb) returns void language sql set search_path='' as $$select food_identity.set_offer_attribute(target_listing,attribute,attribute_value)$$;
create function public.set_offer_package(target_listing uuid,package_sku text,pack_material text,net_weight numeric,weight_unit text,enabled boolean) returns uuid language sql set search_path='' as $$select food_identity.set_offer_package(target_listing,package_sku,pack_material,net_weight,weight_unit,enabled)$$;
create function public.set_offer_price_tier(target_listing uuid,threshold numeric,price numeric) returns void language sql set search_path='' as $$select food_identity.set_offer_price_tier(target_listing,threshold,price)$$;
create function public.public_offer_details(target_listing uuid) returns jsonb language sql stable set search_path='' as $$select food_identity.public_offer_details(target_listing)$$;
revoke all on function public.create_catalog_attribute(uuid,text,text,text,text,text),food_identity.create_catalog_attribute(uuid,text,text,text,text,text),public.set_offer_attribute(uuid,uuid,jsonb),food_identity.set_offer_attribute(uuid,uuid,jsonb),public.set_offer_package(uuid,text,text,numeric,text,boolean),food_identity.set_offer_package(uuid,text,text,numeric,text,boolean),public.set_offer_price_tier(uuid,numeric,numeric),food_identity.set_offer_price_tier(uuid,numeric,numeric),public.public_offer_details(uuid),food_identity.public_offer_details(uuid) from public,anon,authenticated;
grant execute on function public.create_catalog_attribute(uuid,text,text,text,text,text),food_identity.create_catalog_attribute(uuid,text,text,text,text,text),public.set_offer_attribute(uuid,uuid,jsonb),food_identity.set_offer_attribute(uuid,uuid,jsonb),public.set_offer_package(uuid,text,text,numeric,text,boolean),food_identity.set_offer_package(uuid,text,text,numeric,text,boolean),public.set_offer_price_tier(uuid,numeric,numeric),food_identity.set_offer_price_tier(uuid,numeric,numeric) to authenticated;
grant execute on function public.public_offer_details(uuid),food_identity.public_offer_details(uuid) to anon,authenticated;
