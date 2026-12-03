-- Ranked multilingual search and reviewer-curated aliases; preserve eligible-only public access.
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create table public.master_ingredient_aliases(
 master_id uuid not null references public.master_ingredients(id),
 alias text not null check(char_length(alias) between 2 and 120 and alias=lower(btrim(alias))),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 primary key(master_id,alias)
);
alter table public.master_ingredient_aliases enable row level security;
revoke all on public.master_ingredient_aliases from public,anon,authenticated;
grant select on public.master_ingredient_aliases to authenticated;
create policy catalog_alias_reviewer on public.master_ingredient_aliases for select to authenticated using((select food_identity.is_business_reviewer()));
create index catalog_alias_search_idx on public.master_ingredient_aliases using gin(alias extensions.gin_trgm_ops);
create index catalog_name_en_search_idx on public.master_ingredients using gin(lower(name_en) extensions.gin_trgm_ops);
create index catalog_name_hi_search_idx on public.master_ingredients using gin(lower(name_hi) extensions.gin_trgm_ops);
create index catalog_offer_name_search_idx on public.ingredient_listings using gin(lower(name) extensions.gin_trgm_ops) where published;
create index catalog_offer_price_idx on public.ingredient_listings(price_inr_per_kg,id) where published;
create function food_identity.set_catalog_alias(target_master uuid,alias_text text,enabled boolean) returns void language plpgsql security definer set search_path='' as $$
declare normalized text:=lower(btrim(alias_text));
begin
 if not food_identity.is_business_reviewer() then raise exception 'Catalog reviewer required' using errcode='42501';end if;
 if normalized is null or char_length(normalized) not between 2 and 120 or enabled is null or not exists(select 1 from public.master_ingredients where id=target_master) then raise exception 'Invalid alias' using errcode='22023';end if;
 if enabled then insert into public.master_ingredient_aliases(master_id,alias,created_by) values(target_master,normalized,auth.uid()) on conflict do nothing;
 else delete from public.master_ingredient_aliases where master_id=target_master and alias=normalized;end if;
end $$;
create function public.set_catalog_alias(target_master uuid,alias_text text,enabled boolean) returns void language sql set search_path='' as $$select food_identity.set_catalog_alias(target_master,alias_text,enabled)$$;
revoke all on function public.set_catalog_alias(uuid,text,boolean),food_identity.set_catalog_alias(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.set_catalog_alias(uuid,text,boolean),food_identity.set_catalog_alias(uuid,text,boolean) to authenticated;
create function food_identity.catalog_text_rank(q text,english text,hindi text,other_text text) returns integer language sql immutable set search_path='' as $$
 select case when q='' then 1
 when q in(lower(coalesce(english,'')),lower(coalesce(hindi,''))) then 100
 when strpos(lower(coalesce(english,'')),q)>0 or strpos(lower(coalesce(hindi,'')),q)>0 then 85
 when strpos(lower(coalesce(other_text,'')),q)>0 then 50
 when char_length(q)>=4 and greatest(extensions.word_similarity(q,lower(coalesce(english,''))),extensions.word_similarity(q,lower(coalesce(hindi,''))))>=0.45 then 30 else 0 end
$$;
revoke all on function food_identity.catalog_text_rank(text,text,text,text) from public,anon,authenticated;
create or replace function food_identity.master_catalog(term text,page_number integer)
returns table(id uuid,name_en text,name_hi text,category_en text,category_hi text,specification text,offer_count bigint)
language sql stable security definer set search_path='' as $$
 with query as (select lower(btrim(coalesce(term,''))) as q),
 ranked as (select m.id,m.name_en,m.name_hi,c.name_en as category_en,c.name_hi as category_hi,m.specification,
 greatest(food_identity.catalog_text_rank(q.q,m.name_en,m.name_hi,c.name_en||' '||c.name_hi||' '||m.specification),
 coalesce((select max(case when a.alias=q.q then 95 else food_identity.catalog_text_rank(q.q,a.alias,'','') end) from public.master_ingredient_aliases a where a.master_id=m.id),0)) as score
 from public.master_ingredients m join public.ingredient_categories c on c.id=m.category_id cross join query q where char_length(q.q)<=120)
 select r.id,r.name_en,r.name_hi,r.category_en,r.category_hi,r.specification,count(l.id) from ranked r join public.ingredient_listings l on l.master_ingredient_id=r.id
 where r.score>0 and l.published and food_identity.supplier_is_eligible(l.organisation_id)
 group by r.id,r.name_en,r.name_hi,r.category_en,r.category_hi,r.specification,r.score
 order by r.score desc,r.name_en,r.id limit 21 offset (least(greatest(coalesce(page_number,1),1),1000)-1)*20
$$;
create function food_identity.filter_ingredient_offers(term text,page_number integer,category uuid,min_price numeric,max_price numeric,max_moq numeric,package_kg numeric,attribute_code text,min_attribute numeric,max_attribute numeric,sort_order text,target_master uuid)
returns table(id uuid,name text,description text,minimum_kg numeric,price_inr_per_kg numeric,supplier_name text)
language plpgsql stable security definer set search_path='' as $$
declare q text:=lower(btrim(coalesce(term,'')));
begin
 if char_length(q)>120 or page_number is null or page_number not between 1 and 1000 or sort_order is null or sort_order not in('relevance','price_asc','price_desc','moq_asc')
 or (min_price is not null and (min_price<0 or min_price>=1e10)) or (max_price is not null and (max_price<=0 or max_price>=1e10))
 or (min_price is not null and max_price is not null and min_price>max_price)
 or (max_moq is not null and (max_moq<=0 or max_moq>=1e9))
 or (package_kg is not null and (package_kg<=0 or package_kg>=1e9 or package_kg<>round(package_kg,3)))
 or (attribute_code is not null and (category is null or attribute_code!~'^[a-z][a-z0-9_]{1,39}$'))
 or (attribute_code is null and (min_attribute is not null or max_attribute is not null))
 or (min_attribute is not null and (min_attribute::text in('NaN','Infinity','-Infinity') or abs(min_attribute)>=1e12))
 or (max_attribute is not null and (max_attribute::text in('NaN','Infinity','-Infinity') or abs(max_attribute)>=1e12))
 or (min_attribute is not null and max_attribute is not null and min_attribute>max_attribute)
 then raise exception 'Invalid catalogue filters' using errcode='22023';end if;
 return query with ranked as (
 select l.id,l.name,l.description,l.minimum_kg,l.price_inr_per_kg,p.legal_name,
 greatest(food_identity.catalog_text_rank(q,l.name,m.name_hi,l.description||' '||p.legal_name||' '||coalesce(c.name_en,'')||' '||coalesce(c.name_hi,'')),food_identity.catalog_text_rank(q,m.name_en,m.name_hi,''),
 coalesce((select max(case when a.alias=q then 95 else food_identity.catalog_text_rank(q,a.alias,'','') end) from public.master_ingredient_aliases a where a.master_id=m.id),0)) as score
 from public.ingredient_listings l join public.organisation_business_profiles p on p.organisation_id=l.organisation_id
 left join public.master_ingredients m on m.id=l.master_ingredient_id left join public.ingredient_categories c on c.id=m.category_id
 where l.published and food_identity.supplier_is_eligible(l.organisation_id)
 and (target_master is null or l.master_ingredient_id=target_master) and (category is null or m.category_id=category)
 and (min_price is null or l.price_inr_per_kg>=min_price) and (max_price is null or l.price_inr_per_kg<=max_price) and (max_moq is null or l.minimum_kg<=max_moq)
 and (package_kg is null or exists(select 1 from public.ingredient_offer_packages k where k.listing_id=l.id and k.active and k.weight_kg=package_kg))
 and (attribute_code is null or exists(select 1 from public.ingredient_offer_attributes a join public.ingredient_attribute_definitions d on d.id=a.attribute_id where a.listing_id=l.id and d.code=attribute_code and d.kind='number' and d.category_id=m.category_id
 and (min_attribute is null or (case when jsonb_typeof(a.value)='number' then (a.value#>>'{}')::numeric end)>=min_attribute)
 and (max_attribute is null or (case when jsonb_typeof(a.value)='number' then (a.value#>>'{}')::numeric end)<=max_attribute)))
 )
 select r.id,r.name,r.description,r.minimum_kg,r.price_inr_per_kg,r.legal_name from ranked r where r.score>0
 order by case when sort_order='price_asc' then r.price_inr_per_kg end asc,case when sort_order='price_desc' then r.price_inr_per_kg end desc,case when sort_order='moq_asc' then r.minimum_kg end asc,
 r.score desc,r.name,r.id limit 21 offset (page_number-1)*20;
end $$;
create function public.filter_ingredient_offers(term text,page_number integer,category uuid,min_price numeric,max_price numeric,max_moq numeric,package_kg numeric,attribute_code text,min_attribute numeric,max_attribute numeric,sort_order text,target_master uuid)
returns table(id uuid,name text,description text,minimum_kg numeric,price_inr_per_kg numeric,supplier_name text)
language sql stable set search_path='' as $$select * from food_identity.filter_ingredient_offers(term,page_number,category,min_price,max_price,max_moq,package_kg,attribute_code,min_attribute,max_attribute,sort_order,target_master)$$;
create function food_identity.public_catalog_facets() returns jsonb language sql stable security definer set search_path='' as $$
 with eligible as (select distinct m.category_id from public.master_ingredients m join public.ingredient_listings l on l.master_ingredient_id=m.id where l.published and food_identity.supplier_is_eligible(l.organisation_id))
 select jsonb_build_object('categories',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name_en',c.name_en,'name_hi',c.name_hi) order by c.name_en) from public.ingredient_categories c join eligible e on e.category_id=c.id),'[]'::jsonb),
 'attributes',coalesce((select jsonb_agg(jsonb_build_object('category_id',d.category_id,'code',d.code,'label_en',d.label_en,'label_hi',d.label_hi,'unit',d.unit) order by d.code) from public.ingredient_attribute_definitions d join eligible e on e.category_id=d.category_id where d.kind='number'),'[]'::jsonb))
$$;
create function public.public_catalog_facets() returns jsonb language sql stable set search_path='' as $$select food_identity.public_catalog_facets()$$;
revoke all on function public.filter_ingredient_offers(text,integer,uuid,numeric,numeric,numeric,numeric,text,numeric,numeric,text,uuid),food_identity.filter_ingredient_offers(text,integer,uuid,numeric,numeric,numeric,numeric,text,numeric,numeric,text,uuid),public.public_catalog_facets(),food_identity.public_catalog_facets() from public,anon,authenticated;
grant execute on function public.filter_ingredient_offers(text,integer,uuid,numeric,numeric,numeric,numeric,text,numeric,numeric,text,uuid),food_identity.filter_ingredient_offers(text,integer,uuid,numeric,numeric,numeric,numeric,text,numeric,numeric,text,uuid),public.public_catalog_facets(),food_identity.public_catalog_facets() to anon,authenticated;
