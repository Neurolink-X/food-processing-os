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
select public.set_ingredient_published(current_setting('test.listing')::uuid,true);
reset role;
set local role anon;
do $$
begin
  if not exists (select 1 from public.search_ingredients('FRUIT POWDER',1) where id = current_setting('test.listing')::uuid)
    or exists (select 1 from public.search_ingredients('no match',1) where id = current_setting('test.listing')::uuid)
    then raise exception 'Catalog search filtering failed'; end if;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342113',true);
select set_config('test.buyer',public.create_organisation('Procurement buyer')::text,true);
do $$
begin
  begin
    perform public.request_ingredient_quote(current_setting('test.buyer')::uuid,
      current_setting('test.listing')::uuid,0.1,'Kanpur',current_date+14,'Food-grade powder');
    raise exception 'Quantity below MOQ was accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;
select set_config('test.request',public.request_ingredient_quote(current_setting('test.buyer')::uuid,
  current_setting('test.listing')::uuid,10.125,'Kanpur',current_date+14,'Food-grade powder')::text,true);

select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342111',true);
select public.quote_ingredient_request(current_setting('test.request')::uuid,10.10,11,5,current_date+7,'Delivery in four days');
select public.quote_ingredient_request(current_setting('test.request')::uuid,10.05,11,5,current_date+7,'Delivery in three days');

select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342112',true);
do $$
begin
  if exists (select 1 from public.ingredient_rfqs where id = current_setting('test.request')::uuid)
    or exists (select 1 from public.ingredient_quote_revisions where rfq_id = current_setting('test.request')::uuid)
    then raise exception 'RFQ data leaked to unrelated reviewer'; end if;
  begin
    perform public.finish_ingredient_request(current_setting('test.request')::uuid,2);
    raise exception 'Outsider accepted a quote';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c05f003e-70ea-4cad-ab67-27413a342113',true);
do $$
begin
  if (select count(*) from public.ingredient_quote_revisions where rfq_id = current_setting('test.request')::uuid) <> 2
    or not exists (select 1 from public.ingredient_quote_revisions where rfq_id = current_setting('test.request')::uuid
      and revision = 2 and landed_total_inr = 117.76)
    then raise exception 'Revision history or decimal calculation failed'; end if;
  begin
    perform public.finish_ingredient_request(current_setting('test.request')::uuid,1);
    raise exception 'Superseded quote was accepted';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
select public.finish_ingredient_request(current_setting('test.request')::uuid,2);
select public.finish_ingredient_request(current_setting('test.request')::uuid,2);

do $$
begin
  if not exists (select 1 from public.ingredient_rfqs where id = current_setting('test.request')::uuid
    and status = 'accepted' and accepted_revision = 2)
    then raise exception 'Quote acceptance failed'; end if;
end $$;
reset role;
select 'ingredient procurement assertions passed' as result;
rollback;
