begin;

insert into auth.users (id,aud,role,email,email_confirmed_at)
select ('c16f003e-70ea-4cad-ab67-27413a34211' || n)::uuid,
  'authenticated','authenticated','po-test-' || n || '@example.invalid', now()
from generate_series(1,5) as n;
insert into food_identity.business_reviewers values ('c16f003e-70ea-4cad-ab67-27413a342114');

set local role authenticated;
do $$
declare
  supplier_number integer;
  org_id uuid;
  offer_id uuid;
  review_id uuid;
  evidence_id uuid;
begin
  for supplier_number in 2..3 loop
    perform set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a34211' || supplier_number,true);
    org_id := public.create_organisation('PO Supplier ' || supplier_number);
    perform public.save_business_profile(org_id,0,'PO Supplier ' || supplier_number,'supplier','Kanpur','Uttar Pradesh');
    review_id := public.submit_business_review(org_id,1);
    perform set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
    perform public.decide_business_review(review_id,'approved','Synthetic profile checked');
    perform set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a34211' || supplier_number,true);
    evidence_id := public.submit_supplier_evidence(org_id,'Synthetic issuer','PO-TEST-' || supplier_number,current_date+20);
    offer_id := public.create_ingredient_listing(org_id,'PO Test Ingredient','Synthetic listing fixture',5,30);
    perform set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
    perform public.decide_supplier_evidence(evidence_id,'approved','Synthetic evidence checked');
    perform set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a34211' || supplier_number,true);
    perform public.set_ingredient_published(offer_id,true);
    perform set_config('po.offer' || supplier_number,offer_id::text,true);
    perform set_config('po.supplier' || supplier_number,org_id::text,true);
  end loop;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('po.buyer',public.create_organisation('PO Buyer')::text,true);
select set_config('po.group',gen_random_uuid()::text,true);
select set_config('po.winner',public.request_ingredient_quotes(current_setting('po.group')::uuid,current_setting('po.buyer')::uuid,
  array[current_setting('po.offer2')::uuid,current_setting('po.offer3')::uuid],10.125,'Kanpur',current_date+10,'Same spec for all suppliers')::text,true);
select set_config('po.other',(select id::text from public.ingredient_rfqs where group_id=current_setting('po.group')::uuid
  and supplier_id=current_setting('po.supplier3')::uuid),true);
do $$
begin
  if (select count(*) from public.alternative_ingredient_suppliers(current_setting('po.offer2')::uuid)
    where id = current_setting('po.offer3')::uuid) <> 1 then raise exception 'Alternative lookup failed'; end if;
  if public.request_ingredient_quotes(current_setting('po.group')::uuid,current_setting('po.buyer')::uuid,
    array[current_setting('po.offer2')::uuid,current_setting('po.offer3')::uuid],10.125,'Kanpur',current_date+10,'Same spec for all suppliers')
    is distinct from current_setting('po.winner')::uuid then raise exception 'RFQ retry generated a duplicate'; end if;
  begin
    perform public.request_ingredient_quotes(current_setting('po.group')::uuid,current_setting('po.buyer')::uuid,
      array[current_setting('po.offer2')::uuid,current_setting('po.offer3')::uuid],11,'Kanpur',current_date+10,'Changed spec');
    raise exception 'Request key accepted a different payload';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.request_ingredient_quotes(gen_random_uuid(),current_setting('po.buyer')::uuid,
      array[current_setting('po.offer2')::uuid,current_setting('po.offer3')::uuid],1,'Kanpur',current_date+10,'Below supplier MOQ');
    raise exception 'Invalid group was accepted';
  exception when invalid_parameter_value then null;
  end;
  if (select count(*) from public.ingredient_rfq_groups where buyer_id=current_setting('po.buyer')::uuid) <> 1 then
    raise exception 'Failed fan-out left partial state';
  end if;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.quote_ingredient_request(current_setting('po.winner')::uuid,12,20,5,current_date+5,'Delivered within a week');
select public.quote_ingredient_request(current_setting('po.winner')::uuid,11,20,5,current_date+5,'Delivered within six days');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
do $$
begin
  if exists (select 1 from public.ingredient_rfqs where id=current_setting('po.winner')::uuid)
    or exists (select 1 from public.ingredient_quote_revisions where rfq_id=current_setting('po.winner')::uuid)
    or exists (select 1 from public.ingredient_rfq_groups where id=current_setting('po.group')::uuid)
    then raise exception 'Sibling supplier information leaked'; end if;
end $$;
select public.quote_ingredient_request(current_setting('po.other')::uuid,13,22,5,current_date+5,'Delivered within a week');

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$
begin
  if (select count(*) from public.ingredient_quote_revisions
    where rfq_id in (current_setting('po.winner')::uuid,current_setting('po.other')::uuid)) <> 3 then
    raise exception 'Buyer comparison is missing quotes';
  end if;
  begin
    perform public.finish_ingredient_request(current_setting('po.winner')::uuid,1);
    raise exception 'Superseded revision created an order';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
select public.finish_ingredient_request(current_setting('po.winner')::uuid,2);
select public.finish_ingredient_request(current_setting('po.winner')::uuid,2);

do $$
begin
  if (select count(*) from public.ingredient_purchase_orders where group_id=current_setting('po.group')::uuid) <> 1
    or not exists (select 1 from public.ingredient_purchase_orders where rfq_id=current_setting('po.winner')::uuid
      and accepted_revision=2 and landed_total_inr=136.38 and supplier_name='PO Supplier 2')
    or not exists (select 1 from public.ingredient_rfqs where id=current_setting('po.other')::uuid and status='closed') then
    raise exception 'Order snapshot, exclusivity or remaining quote state incorrect';
  end if;
  begin
    perform public.finish_ingredient_request(current_setting('po.other')::uuid,1);
    raise exception 'Losing quote produced a second order';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
do $$
begin
  if exists (select 1 from public.ingredient_purchase_orders where group_id=current_setting('po.group')::uuid)
    then raise exception 'Losing supplier can view the purchase order'; end if;
end $$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$
begin
  if not exists (select 1 from public.ingredient_purchase_orders where group_id=current_setting('po.group')::uuid)
    then raise exception 'Selected supplier cannot view the purchase order'; end if;
  begin
    update public.ingredient_purchase_orders set landed_total_inr=0 where group_id=current_setting('po.group')::uuid;
    raise exception 'Purchase order allowed direct edits';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342114',true);
select set_config('po.category',public.create_ingredient_category('PO canonical test','परीक्षण श्रेणी')::text,true);
select set_config('po.master',public.create_master_ingredient(current_setting('po.category')::uuid,'PO Test Ingredient','परीक्षण सामग्री','Canonical fixture only')::text,true);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.link_master_ingredient(current_setting('po.offer2')::uuid,current_setting('po.master')::uuid);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
select set_config('po.hindi',public.create_ingredient_listing(current_setting('po.supplier3')::uuid,'परीक्षण सामग्री','Hindi canonical fixture',5,31)::text,true);
select public.link_master_ingredient(current_setting('po.hindi')::uuid,current_setting('po.master')::uuid);
select public.set_ingredient_published(current_setting('po.hindi')::uuid,true);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$ begin
 if not exists(select 1 from public.alternative_ingredient_suppliers(current_setting('po.offer2')::uuid) where id=current_setting('po.hindi')::uuid) or exists(select 1 from public.alternative_ingredient_suppliers(current_setting('po.offer2')::uuid) where id=current_setting('po.offer3')::uuid) then raise exception 'Canonical alternative mismatch'; end if;
 begin
 perform public.request_ingredient_quotes(gen_random_uuid(),current_setting('po.buyer')::uuid,array[current_setting('po.offer2')::uuid,current_setting('po.offer3')::uuid],10,'Kanpur',current_date+10,'Mismatched canonical status');
 raise exception 'Unlinked offer accepted with canonical offer';
 exception when invalid_parameter_value then null; end;
end $$;
select set_config('po.canonicalgroup',gen_random_uuid()::text,true);
select public.request_ingredient_quotes(current_setting('po.canonicalgroup')::uuid,current_setting('po.buyer')::uuid,array[current_setting('po.offer2')::uuid,current_setting('po.hindi')::uuid],10,'Kanpur',current_date+10,'Canonical bilingual comparison');
do $$ begin
 if (select count(*) from public.ingredient_rfqs where group_id=current_setting('po.canonicalgroup')::uuid)<>2 then raise exception 'Canonical fanout failed'; end if;
end $$;
select set_config('po.checkout1',public.request_ingredient_quote(current_setting('po.buyer')::uuid,current_setting('po.offer2')::uuid,10,'Kanpur',current_date+10,'Checkout fixture one')::text,true);
select set_config('po.checkout2',public.request_ingredient_quote(current_setting('po.buyer')::uuid,current_setting('po.hindi')::uuid,10,'Kanpur',current_date+10,'Checkout fixture two')::text,true);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.quote_ingredient_request(current_setting('po.checkout1')::uuid,10,5,2,current_date+5,'Checkout terms one');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
select public.quote_ingredient_request(current_setting('po.checkout2')::uuid,20,5,3,current_date+5,'Checkout terms two');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
select set_config('po.checkoutkey',gen_random_uuid()::text,true);
do $$begin
 begin perform public.checkout_ingredient_quotes(current_setting('po.checkoutkey')::uuid,current_setting('po.buyer')::uuid,jsonb_build_object(current_setting('po.checkout1'),1,current_setting('po.checkout2'),2),315);raise exception 'Stale checkout succeeded';exception when object_not_in_prerequisite_state then null;end;
 if exists(select 1 from public.ingredient_purchase_orders where rfq_id in(current_setting('po.checkout1')::uuid,current_setting('po.checkout2')::uuid)) then raise exception 'Partial checkout survived';end if;
end$$;
select public.checkout_ingredient_quotes(current_setting('po.checkoutkey')::uuid,current_setting('po.buyer')::uuid,jsonb_build_object(current_setting('po.checkout1'),1,current_setting('po.checkout2'),1),315);
select public.checkout_ingredient_quotes(current_setting('po.checkoutkey')::uuid,current_setting('po.buyer')::uuid,jsonb_build_object(current_setting('po.checkout2'),1,current_setting('po.checkout1'),1),315);
do $$begin
 if (select count(*) from public.ingredient_checkout_orders where checkout_id=current_setting('po.checkoutkey')::uuid)<>2 then raise exception 'Checkout order count wrong';end if;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
do $$begin
 if exists(select 1 from public.ingredient_checkouts where id=current_setting('po.checkoutkey')::uuid) then raise exception 'Supplier saw buyer checkout';end if;
end$$;

reset role;
select 'multi-supplier order assertions passed' as result;
rollback;
