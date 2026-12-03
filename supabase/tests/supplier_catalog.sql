begin;
insert into auth.users (id,aud,role,email,email_confirmed_at) values
('c05f003e-70ea-4cad-ab67-27413a342111','authenticated','authenticated','catalog-owner@example.invalid',now()),
('c05f003e-70ea-4cad-ab67-27413a342112','authenticated','authenticated','catalog-reviewer@example.invalid',now()),
('c05f003e-70ea-4cad-ab67-27413a342113','authenticated','authenticated','catalog-outsider@example.invalid',now());
insert into food_identity.business_reviewers values
('c05f003e-70ea-4cad-ab67-27413a342111'),('c05f003e-70ea-4cad-ab67-27413a342112');

set local role authenticated;
select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('test.org',public.create_organisation('Catalog test tenant')::text,true);
select public.save_business_profile(current_setting('test.org')::uuid,0,'Catalog Test Ltd','supplier','Kanpur','Uttar Pradesh');
select set_config('test.review',public.submit_business_review(current_setting('test.org')::uuid,1)::text,true);
select set_config('test.listing',public.create_ingredient_listing(current_setting('test.org')::uuid,
  'Synthetic fruit powder','Test listing only, never retained.',1.125,54.23)::text,true);
do $$
begin
  begin
    perform public.set_ingredient_published(current_setting('test.listing')::uuid,true);
    raise exception 'Draft published without approval';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342112',true);
select public.decide_business_review(current_setting('test.review')::uuid,'approved','Synthetic profile review.');
select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('test.evidence',public.submit_supplier_evidence(current_setting('test.org')::uuid,
  'Synthetic issuer','TEST-CATALOG-1',current_date + 10)::text,true);
do $$
begin
  begin
    perform public.decide_supplier_evidence(current_setting('test.evidence')::uuid,'approved','Self approval');
    raise exception 'Self approval succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342113',true);
do $$
begin
  if exists (select 1 from public.supplier_evidence where id = current_setting('test.evidence')::uuid)
    or exists (select 1 from public.ingredient_listings where id = current_setting('test.listing')::uuid) then
    raise exception 'Private record leaked';
  end if;
end $$;

select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342112',true);
select public.decide_supplier_evidence(current_setting('test.evidence')::uuid,'approved','Synthetic evidence checked.');
select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342111',true);

select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342112',true);
select set_config('test.category',public.create_ingredient_category('Synthetic fruit category','परीक्षण श्रेणी')::text,true);
select set_config('test.master',public.create_master_ingredient(current_setting('test.category')::uuid,'Synthetic fruit powder','परीक्षण फल चूर्ण','Synthetic identity specification')::text,true);
select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342113',true);
do $$ begin
 begin perform public.create_ingredient_category('Forbidden','निषिद्ध'); raise exception 'Outsider created category'; exception when insufficient_privilege then null; end;
 begin perform public.link_master_ingredient(current_setting('test.listing')::uuid,current_setting('test.master')::uuid); raise exception 'Outsider linked offer'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342111',true);
select public.link_master_ingredient(current_setting('test.listing')::uuid,current_setting('test.master')::uuid);
select public.link_master_ingredient(current_setting('test.listing')::uuid,current_setting('test.master')::uuid);
select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342112',true);
select public.set_catalog_alias(current_setting('test.master')::uuid,'fruit flour',true);
select public.set_catalog_alias(current_setting('test.master')::uuid,'fruit flour',true);
select set_config('test.attribute',public.create_catalog_attribute(current_setting('test.category')::uuid,'moisture','Moisture','नमी','number','%')::text,true);
select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342111',true);
select public.set_offer_attribute(current_setting('test.listing')::uuid,current_setting('test.attribute')::uuid,'4.2'::jsonb);
select public.set_offer_package(current_setting('test.listing')::uuid,'PACK-500','Food grade pouch',500,'g',true);
select public.set_offer_price_tier(current_setting('test.listing')::uuid,10,50);
select public.set_offer_price_tier(current_setting('test.listing')::uuid,100,45);
do $$begin
 begin perform public.set_offer_attribute(current_setting('test.listing')::uuid,current_setting('test.attribute')::uuid,'"wrong"'::jsonb);raise exception 'Invalid type accepted';exception when invalid_parameter_value then null;end;
 begin perform public.set_offer_price_tier(current_setting('test.listing')::uuid,50,51);raise exception 'Increasing tier accepted';exception when invalid_parameter_value then null;end;
 begin perform public.set_offer_package(current_setting('test.listing')::uuid,'PACK-BAD','Pouch',0.5,'g',true);raise exception 'Subgram precision accepted';exception when invalid_parameter_value then null;end;
 if public.public_offer_details(current_setting('test.listing')::uuid) is not null then raise exception 'Draft details exposed';end if;
end$$;
select public.set_ingredient_published(current_setting('test.listing')::uuid,true);
reset role;
set local role anon;
do $$
begin
  if not exists (select 1 from public.public_ingredients()
    where id = current_setting('test.listing')::uuid and minimum_kg = 1.125 and price_inr_per_kg = 54.23)
    then raise exception 'Eligible listing missing'; end if;
  if not exists(select 1 from public.master_catalog('परीक्षण',1) where id=current_setting('test.master')::uuid and offer_count=1) or not exists(select 1 from public.master_catalog_offers(current_setting('test.master')::uuid,1) where id=current_setting('test.listing')::uuid and price_inr_per_kg=54.23) then raise exception 'Canonical offer missing'; end if;
  if not exists(select 1 from public.master_catalog('fruit flour',1) where id=current_setting('test.master')::uuid) then raise exception 'Alias match missing';end if;
  if not exists(select 1 from public.master_catalog('frut powder',1) where id=current_setting('test.master')::uuid) then raise exception 'Typo match missing';end if;
  if not exists(select 1 from public.filter_ingredient_offers('fruit flour',1,current_setting('test.category')::uuid,50,55,2,0.5,'moisture',4,5,'price_asc',null) where id=current_setting('test.listing')::uuid) then raise exception 'Combined filter failed';end if;
  if exists(select 1 from public.filter_ingredient_offers('',1,null,null,53,null,null,null,null,null,'relevance',null) where id=current_setting('test.listing')::uuid) then raise exception 'Price filter ignored';end if;
  if exists(select 1 from public.filter_ingredient_offers('',1,null,null,null,null,1,null,null,null,'relevance',null) where id=current_setting('test.listing')::uuid) then raise exception 'Packaging filter ignored';end if;
  if exists(select 1 from public.filter_ingredient_offers('',1,current_setting('test.category')::uuid,null,null,null,null,'moisture',5,6,'relevance',null) where id=current_setting('test.listing')::uuid) then raise exception 'Numeric attribute filter ignored';end if;
  if not exists(select 1 from jsonb_array_elements(public.public_catalog_facets()->'categories') c where c->>'id'=current_setting('test.category')) then raise exception 'Facet missing';end if;
  if (public.public_offer_details(current_setting('test.listing')::uuid)->'packages'->0->>'weight_kg')::numeric<>0.5 or jsonb_array_length(public.public_offer_details(current_setting('test.listing')::uuid)->'tiers')<>2 then raise exception 'Public details missing';end if;
  begin
    perform 1 from public.supplier_evidence limit 1;
    raise exception 'Private evidence visible to anon';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
update public.supplier_evidence set valid_through = current_date - 2 where id = current_setting('test.evidence')::uuid;
set local role anon;
do $$
begin
  if exists (select 1 from public.public_ingredients() where id = current_setting('test.listing')::uuid)
    then raise exception 'Listing survived evidence expiry'; end if;
  if public.public_offer_details(current_setting('test.listing')::uuid) is not null then raise exception 'Expired details exposed';end if;
  if exists(select 1 from public.filter_ingredient_offers('fruit flour',1,null,null,null,null,null,null,null,null,'relevance',null) where id=current_setting('test.listing')::uuid) then raise exception 'Expired offer found through alias';end if;
  if exists(select 1 from public.master_catalog_offers(current_setting('test.master')::uuid,1)) or exists(select 1 from public.master_catalog('',1) where id=current_setting('test.master')::uuid) then raise exception 'Expired offer exposed through master catalog'; end if;
end $$;
reset role;
update public.supplier_evidence set valid_through = current_date + 10 where id = current_setting('test.evidence')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342112',true);
select public.decide_supplier_evidence(current_setting('test.evidence')::uuid,'revoked','Synthetic revocation checked.');
reset role;
set local role anon;
do $$
begin
  if exists (select 1 from public.public_ingredients() where id = current_setting('test.listing')::uuid)
    then raise exception 'Listing survived revocation'; end if;
end $$;
reset role;
select 'supplier catalog assertions passed' as result;
rollback;
