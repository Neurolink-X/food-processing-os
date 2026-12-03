-- Canonical ingredient identities are distinct from commercial offers. No supplier or certification data is seeded.
create table public.ingredient_categories (
 id uuid primary key default gen_random_uuid(),
 name_en text not null check(char_length(btrim(name_en)) between 2 and 120),
 name_hi text not null check(char_length(btrim(name_hi)) between 2 and 120),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
create unique index ingredient_category_name_idx on public.ingredient_categories(lower(btrim(name_en)));
create table public.master_ingredients (
 id uuid primary key default gen_random_uuid(), category_id uuid not null references public.ingredient_categories(id),
 name_en text not null check(char_length(btrim(name_en)) between 2 and 120),
 name_hi text not null check(char_length(btrim(name_hi)) between 2 and 120),
 specification text not null check(char_length(btrim(specification)) between 10 and 1000),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
create unique index master_ingredient_name_idx on public.master_ingredients(lower(btrim(name_en)));
create index master_ingredient_category_idx on public.master_ingredients(category_id);
alter table public.ingredient_categories enable row level security;
alter table public.master_ingredients enable row level security;
revoke all on public.ingredient_categories,public.master_ingredients from public,anon,authenticated;
grant select on public.ingredient_categories,public.master_ingredients to authenticated;
create policy category_verified_read on public.ingredient_categories for select to authenticated using ((select food_identity.verified_actor_email()) is not null);
create policy master_verified_read on public.master_ingredients for select to authenticated using ((select food_identity.verified_actor_email()) is not null);
alter table public.ingredient_listings add column master_ingredient_id uuid references public.master_ingredients(id);
create index listing_master_idx on public.ingredient_listings(master_ingredient_id) where master_ingredient_id is not null;
create function food_identity.create_ingredient_category(category_en text,category_hi text)
returns uuid language plpgsql security definer set search_path='' as $$
declare key uuid;
begin
 if not food_identity.is_business_reviewer() then raise exception 'Catalog reviewer required' using errcode='42501'; end if;
 insert into public.ingredient_categories(name_en,name_hi,created_by) values(btrim(category_en),btrim(category_hi),auth.uid()) returning id into key;
 return key;
end $$;
create function food_identity.create_master_ingredient(category uuid,ingredient_en text,ingredient_hi text,identity_spec text)
returns uuid language plpgsql security definer set search_path='' as $$
declare key uuid;
begin
 if not food_identity.is_business_reviewer() then raise exception 'Catalog reviewer required' using errcode='42501'; end if;
 insert into public.master_ingredients(category_id,name_en,name_hi,specification,created_by)
 values(category,btrim(ingredient_en),btrim(ingredient_hi),btrim(identity_spec),auth.uid()) returning id into key;
 return key;
end $$;
create function food_identity.link_master_ingredient(target_listing uuid,target_master uuid)
returns void language plpgsql security definer set search_path='' as $$
declare org uuid; actor uuid; item public.ingredient_listings%rowtype; master public.master_ingredients%rowtype;
begin
 select organisation_id into org from public.ingredient_listings where id=target_listing;
 perform 1 from public.organisations where id=org for update;
 actor:=food_identity.require_team_role(org,array['owner']);
 select * into item from public.ingredient_listings where id=target_listing for update;
 select * into master from public.master_ingredients where id=target_master;
 if not found or lower(btrim(item.name)) not in(lower(btrim(master.name_en)),lower(btrim(master.name_hi))) then
  raise exception 'Exact canonical ingredient identity required' using errcode='22023'; end if;
 if item.master_ingredient_id=target_master then return; end if;
 if item.master_ingredient_id is not null then raise exception 'Existing master identity cannot be silently replaced' using errcode='55000'; end if;
 update public.ingredient_listings set master_ingredient_id=target_master where id=target_listing;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'catalog.master_identity_linked');
end $$;
create function food_identity.master_catalog(term text,page_number integer)
returns table(id uuid,name_en text,name_hi text,category_en text,category_hi text,specification text,offer_count bigint)
language sql stable security definer set search_path='' as $$
 select m.id,m.name_en,m.name_hi,c.name_en,c.name_hi,m.specification,count(l.id)
 from public.master_ingredients m join public.ingredient_categories c on c.id=m.category_id
 join public.ingredient_listings l on l.master_ingredient_id=m.id
 where l.published and food_identity.supplier_is_eligible(l.organisation_id)
 and char_length(coalesce(term,''))<=120
 and (coalesce(btrim(term),'')='' or strpos(lower(m.name_en||' '||m.name_hi||' '||c.name_en||' '||c.name_hi||' '||m.specification),lower(btrim(term)))>0)
 group by m.id,m.name_en,m.name_hi,c.name_en,c.name_hi,m.specification
 order by m.name_en,m.id limit 21 offset (least(greatest(coalesce(page_number,1),1),1000)-1)*20
$$;
create function food_identity.master_catalog_offers(target_master uuid,page_number integer)
returns table(id uuid,name text,description text,minimum_kg numeric,price_inr_per_kg numeric,supplier_name text)
language sql stable security definer set search_path='' as $$
 select l.id,l.name,l.description,l.minimum_kg,l.price_inr_per_kg,p.legal_name
 from public.ingredient_listings l join public.organisation_business_profiles p on p.organisation_id=l.organisation_id
 where l.master_ingredient_id=target_master and l.published and food_identity.supplier_is_eligible(l.organisation_id)
 order by l.price_inr_per_kg,l.id limit 21 offset (least(greatest(coalesce(page_number,1),1),1000)-1)*20
$$;
create function public.create_ingredient_category(category_en text,category_hi text) returns uuid language sql set search_path='' as $$select food_identity.create_ingredient_category(category_en,category_hi)$$;
create function public.create_master_ingredient(category uuid,ingredient_en text,ingredient_hi text,identity_spec text) returns uuid language sql set search_path='' as $$select food_identity.create_master_ingredient(category,ingredient_en,ingredient_hi,identity_spec)$$;
create function public.link_master_ingredient(target_listing uuid,target_master uuid) returns void language sql set search_path='' as $$select food_identity.link_master_ingredient(target_listing,target_master)$$;
create function public.master_catalog(term text,page_number integer) returns table(id uuid,name_en text,name_hi text,category_en text,category_hi text,specification text,offer_count bigint) language sql stable set search_path='' as $$select * from food_identity.master_catalog(term,page_number)$$;
create function public.master_catalog_offers(target_master uuid,page_number integer) returns table(id uuid,name text,description text,minimum_kg numeric,price_inr_per_kg numeric,supplier_name text) language sql stable set search_path='' as $$select * from food_identity.master_catalog_offers(target_master,page_number)$$;
revoke all on function public.create_ingredient_category(text,text),food_identity.create_ingredient_category(text,text),public.create_master_ingredient(uuid,text,text,text),food_identity.create_master_ingredient(uuid,text,text,text),public.link_master_ingredient(uuid,uuid),food_identity.link_master_ingredient(uuid,uuid),public.master_catalog(text,integer),food_identity.master_catalog(text,integer),public.master_catalog_offers(uuid,integer),food_identity.master_catalog_offers(uuid,integer) from public,anon,authenticated;
grant execute on function public.create_ingredient_category(text,text),food_identity.create_ingredient_category(text,text),public.create_master_ingredient(uuid,text,text,text),food_identity.create_master_ingredient(uuid,text,text,text),public.link_master_ingredient(uuid,uuid),food_identity.link_master_ingredient(uuid,uuid) to authenticated;
grant execute on function public.master_catalog(text,integer),food_identity.master_catalog(text,integer),public.master_catalog_offers(uuid,integer),food_identity.master_catalog_offers(uuid,integer) to anon,authenticated;
