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

reset role;
insert into public.organisation_memberships(organisation_id,user_id,role) values(current_setting('po.buyer')::uuid,'c16f003e-70ea-4cad-ab67-27413a342115','manager');
set local role authenticated;
select public.configure_procurement(current_setting('po.buyer')::uuid,true,100);
select set_config('pc.rfq',public.request_ingredient_quote(current_setting('po.buyer')::uuid,current_setting('po.offer2')::uuid,10,'Kanpur',current_date+10,'Approval fixture')::text,true);
select set_config('pc.rfq2',public.request_ingredient_quote(current_setting('po.buyer')::uuid,current_setting('po.offer3')::uuid,10,'Kanpur',current_date+10,'Second approval fixture')::text,true);
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true);
select public.quote_ingredient_request(current_setting('pc.rfq')::uuid,10,5,2,current_date+5,'Fixture terms');
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342113',true);
select public.quote_ingredient_request(current_setting('pc.rfq2')::uuid,10,5,2,current_date+5,'Fixture terms');
do $$begin
 if exists(select 1 from public.procurement_policies where buyer_id=current_setting('po.buyer')::uuid) then raise exception 'Supplier saw buyer budget';end if;
 begin perform public.procurement_summary(current_setting('po.buyer')::uuid);raise exception 'Outsider read summary';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342115',true);
select public.request_procurement_approval(current_setting('po.buyer')::uuid,current_setting('pc.rfq')::uuid,1);
select public.request_procurement_approval(current_setting('po.buyer')::uuid,current_setting('pc.rfq')::uuid,1);
select public.request_procurement_approval(current_setting('po.buyer')::uuid,current_setting('pc.rfq2')::uuid,1);
select public.save_procurement_supplier(current_setting('po.buyer')::uuid,current_setting('pc.rfq')::uuid,true);
select public.save_procurement_supplier(current_setting('po.buyer')::uuid,current_setting('pc.rfq')::uuid,true);
do $$begin
 if (select count(*) from public.procurement_saved_suppliers where buyer_id=current_setting('po.buyer')::uuid)<>1 then raise exception 'Save replay duplicate';end if;
 begin perform public.configure_procurement(current_setting('po.buyer')::uuid,false,null);raise exception 'Manager bypassed policy';exception when insufficient_privilege then null;end;
 begin perform public.review_procurement_approval(current_setting('po.buyer')::uuid,current_setting('pc.rfq')::uuid,1,'approved','Self approval');raise exception 'Manager approved';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342111',true);
do $$begin
 begin perform public.finish_ingredient_request(current_setting('pc.rfq')::uuid,1);raise exception 'Unapproved order issued';exception when object_not_in_prerequisite_state then null;end;
end$$;
select public.review_procurement_approval(current_setting('po.buyer')::uuid,current_setting('pc.rfq')::uuid,1,'approved','Owner review');
select public.review_procurement_approval(current_setting('po.buyer')::uuid,current_setting('pc.rfq2')::uuid,1,'approved','Owner review');
do $$begin
 begin perform public.finish_ingredient_request(current_setting('pc.rfq')::uuid,1);raise exception 'Over budget order issued';exception when object_not_in_prerequisite_state then null;end;
end$$;
select public.configure_procurement(current_setting('po.buyer')::uuid,true,150);
do $$begin
 begin
 perform public.checkout_ingredient_quotes(gen_random_uuid(),current_setting('po.buyer')::uuid,jsonb_build_object(current_setting('pc.rfq'),1,current_setting('pc.rfq2'),1),214);
 raise exception 'Combined order exceeded budget';
 exception when object_not_in_prerequisite_state then null;end;
 if exists(select 1 from public.ingredient_purchase_orders where buyer_id=current_setting('po.buyer')::uuid) then raise exception 'Partial budget checkout survived';end if;
 if exists(select 1 from public.procurement_approvals where buyer_id=current_setting('po.buyer')::uuid and order_id is not null) then raise exception 'Failed checkout consumed approval';end if;
end$$;
select public.finish_ingredient_request(current_setting('pc.rfq')::uuid,1);
select public.finish_ingredient_request(current_setting('pc.rfq')::uuid,1);
do $$begin
 if (public.procurement_summary(current_setting('po.buyer')::uuid)->>'committed_inr')::numeric<>107 then raise exception 'Commitment balance incorrect';end if;
 if not exists(select 1 from public.procurement_approvals where rfq_id=current_setting('pc.rfq')::uuid and order_id is not null) then raise exception 'Approval not linked';end if;
 begin perform public.finish_ingredient_request(current_setting('pc.rfq2')::uuid,1);raise exception 'Second order overspent';exception when object_not_in_prerequisite_state then null;end;
end$$;
select public.save_procurement_supplier(current_setting('po.buyer')::uuid,current_setting('pc.rfq')::uuid,false);
do $$begin
 if exists(select 1 from public.procurement_saved_suppliers where buyer_id=current_setting('po.buyer')::uuid) then raise exception 'Supplier removal failed';end if;
end$$;
reset role;
select 'procurement control assertions passed' as result;
rollback;
