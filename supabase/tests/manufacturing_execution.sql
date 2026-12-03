begin;
-- Local/hosted isolated rollback fixture, never persistent accounts or production orders.
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('d9060000-0000-4000-8000-000000000001','authenticated','authenticated','maker-fixture-buyer@example.invalid',now()),
('d9060000-0000-4000-8000-000000000002','authenticated','authenticated','maker-fixture-supplier@example.invalid',now()),
('d9060000-0000-4000-8000-000000000003','authenticated','authenticated','maker-fixture-reviewer@example.invalid',now()),
('d9060000-0000-4000-8000-000000000004','authenticated','authenticated','maker-fixture-outsider@example.invalid',now());
insert into food_identity.business_reviewers values('d9060000-0000-4000-8000-000000000003');
insert into food_identity.platform_admins values('d9060000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select set_config('test.buyer',public.create_organisation('Manufacturing fixture buyer')::text,true);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select set_config('test.maker',public.create_organisation('Manufacturing fixture maker')::text,true);
select public.save_business_profile(current_setting('test.maker')::uuid,0,'Manufacturing fixture maker','manufacturer','Kanpur','Uttar Pradesh');
select set_config('test.review',public.submit_business_review(current_setting('test.maker')::uuid,1)::text,true);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000003',true);
select public.decide_business_review(current_setting('test.review')::uuid,'approved','Synthetic profile review');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select set_config('test.evidence',public.submit_supplier_evidence(current_setting('test.maker')::uuid,'Synthetic issuer','MAKER-FIXTURE',current_date+20)::text,true);
select set_config('test.raw',public.create_ingredient_listing(current_setting('test.maker')::uuid,'Fixture raw','Synthetic raw material',1,10)::text,true);
select set_config('test.output',public.create_ingredient_listing(current_setting('test.maker')::uuid,'Fixture finished','Synthetic output product',1,20)::text,true);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000003',true);
select public.decide_supplier_evidence(current_setting('test.evidence')::uuid,'approved','Synthetic evidence review');
select set_config('test.mode_revision',(select revision::text from public.current_business_mode()),true);
select set_config('test.mode', (select public.set_business_mode('ingredients',current_setting('test.mode_revision')::integer,'Synthetic rollback mode check'))::text,true);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.set_business_mode('multipurpose',current_setting('test.mode')::integer,'Unprivileged mode change');
 raise exception 'Non-admin changed mode'; exception when insufficient_privilege then null; end;
 begin perform public.request_manufacturing(gen_random_uuid(),current_setting('test.buyer')::uuid,current_setting('test.maker')::uuid,'contract','Fixture finished',8,'Synthetic pack','Synthetic requirements',current_date+5);
 raise exception 'Disabled mode accepted manufacturing request'; exception when object_not_in_prerequisite_state then null; end;
end $$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000003',true);
select public.set_business_mode('multipurpose',current_setting('test.mode')::integer,'Restore fixture commerce');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select set_config('test.project',gen_random_uuid()::text,true);
select public.request_manufacturing(current_setting('test.project')::uuid,current_setting('test.buyer')::uuid,current_setting('test.maker')::uuid,'private_label','Fixture finished',8,'Synthetic pack','Synthetic requirements',current_date+5);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select public.quote_manufacturing(current_setting('test.project')::uuid,0,100,20,30,5,2,1,current_date+3,'Synthetic quote');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select public.decide_manufacturing(current_setting('test.project')::uuid,1);
select public.record_manufacturing_agreement(current_setting('test.project')::uuid,0,'FIXTURE-EXTERNAL','Synthetic external agreement');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select public.record_manufacturing_bom(current_setting('test.project')::uuid,0,8,jsonb_build_array(jsonb_build_object('listing',current_setting('test.raw'),'kg',10,'cost_per_kg',10)),'Synthetic BOM');
do $$ begin
 begin perform public.schedule_manufacturing(current_setting('test.project')::uuid,1,current_setting('test.output')::uuid,current_date);
 raise exception 'Unconfirmed agreement permitted schedule'; exception when object_not_in_prerequisite_state then null; end;
end $$;
select public.confirm_manufacturing_agreement(current_setting('test.project')::uuid,1);
select public.schedule_manufacturing(current_setting('test.project')::uuid,1,current_setting('test.output')::uuid,current_date);
select set_config('test.machine',gen_random_uuid()::text,true);
select set_config('test.smallmachine',gen_random_uuid()::text,true);
select set_config('test.maint',gen_random_uuid()::text,true);
select public.register_manufacturing_machine(current_setting('test.maker')::uuid,current_setting('test.machine')::uuid,'FIXTURE-M01','Synthetic mixer',10);
select public.register_manufacturing_machine(current_setting('test.maker')::uuid,current_setting('test.machine')::uuid,'FIXTURE-M01','Synthetic mixer',10);
select public.register_manufacturing_machine(current_setting('test.maker')::uuid,current_setting('test.smallmachine')::uuid,'FIXTURE-M02','Synthetic small mixer',5);
do $$begin
 begin perform public.assign_manufacturing_machine(current_setting('test.project')::uuid,current_setting('test.smallmachine')::uuid,current_date);raise exception 'Insufficient capacity accepted';exception when object_not_in_prerequisite_state then null;end;
end$$;
select public.plan_machine_maintenance(current_setting('test.machine')::uuid,current_setting('test.maint')::uuid,current_date,current_date,'calibration','Synthetic calibration');
do $$begin
 begin perform public.assign_manufacturing_machine(current_setting('test.project')::uuid,current_setting('test.machine')::uuid,current_date);raise exception 'Maintenance overlap accepted';exception when object_not_in_prerequisite_state then null;end;
end$$;
select public.complete_machine_maintenance(current_setting('test.maint')::uuid,'Synthetic evidence');
select set_config('test.machine2',gen_random_uuid()::text,true);
select public.register_manufacturing_machine(current_setting('test.maker')::uuid,current_setting('test.machine2')::uuid,'FIXTURE-M03','Synthetic spare mixer',12);
select public.assign_manufacturing_machine(current_setting('test.project')::uuid,current_setting('test.machine2')::uuid,current_date);
select public.assign_manufacturing_machine(current_setting('test.project')::uuid,current_setting('test.machine2')::uuid,current_date);
do $$begin
 if not exists(select 1 from public.manufacturing_machine_bookings where project_id=current_setting('test.project')::uuid and output_kg=8) then raise exception 'Capacity allocation missing';end if;
 begin perform public.plan_machine_maintenance(current_setting('test.machine2')::uuid,gen_random_uuid(),current_date,current_date,'repair','Synthetic conflicting repair');raise exception 'Maintenance overlapped booked run';exception when object_not_in_prerequisite_state then null;end;
end$$;

select public.set_ingredient_quality_reviewer(current_setting('test.maker')::uuid,'d9060000-0000-4000-8000-000000000002',true);
select set_config('test.lot',public.record_ingredient_lot(current_setting('test.raw')::uuid,'MAKER-FIXTURE-INPUT',12,current_date+10)::text,true);
select public.record_farm_intake(current_setting('test.lot')::uuid,'Synthetic FPO','Kanpur','FIXTURE-INTAKE',current_date);
select public.release_ingredient_lot(current_setting('test.lot')::uuid,'FIXTURE-QA','Synthetic inspection');
do $$ begin
 begin perform public.complete_manufacturing_run(current_setting('test.project')::uuid,'FIXTURE-BAD',8,current_date+5,'Synthetic incorrect inputs',jsonb_build_object(current_setting('test.lot'),9));
 raise exception 'BOM mismatch accepted'; exception when invalid_parameter_value then null; end;
 if exists(select 1 from public.ingredient_stock_lots where batch_reference='FIXTURE-BAD') then raise exception 'Failed run created output'; end if;
end $$;
select set_config('test.completed',public.complete_manufacturing_run(current_setting('test.project')::uuid,'FIXTURE-OUTPUT',7.5,current_date+5,'Synthetic actual processing',jsonb_build_object(current_setting('test.lot'),10))::text,true);
do $$ begin
 if public.complete_manufacturing_run(current_setting('test.project')::uuid,'FIXTURE-OUTPUT',7.5,current_date+5,'Synthetic actual processing',jsonb_build_object(current_setting('test.lot'),10))::text is distinct from current_setting('test.completed') then raise exception 'Run retry duplicated output'; end if;
 if not exists(select 1 from public.ingredient_stock_lots where id=current_setting('test.lot')::uuid and processed_kg=10) or not exists(select 1 from public.ingredient_stock_lots where id=current_setting('test.completed')::uuid and status='hold' and quantity_kg=7.5) then raise exception 'Stock consumption or hold incorrect'; end if;
end $$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
do $$ begin
 if exists(select 1 from public.manufacturing_bom_versions where project_id=current_setting('test.project')::uuid) or exists(select 1 from public.manufacturing_schedules where project_id=current_setting('test.project')::uuid) then raise exception 'Buyer accessed internal BOM or stock'; end if;
 if exists(select 1 from public.manufacturing_machines where id=current_setting('test.machine2')::uuid) or exists(select 1 from public.manufacturing_machine_bookings where project_id=current_setting('test.project')::uuid) then raise exception 'Buyer accessed private equipment';end if;
 if not exists(select 1 from public.manufacturing_agreements where project_id=current_setting('test.project')::uuid and maker_confirmed_at is not null) then raise exception 'Confirmed agreement hidden from buyer'; end if;
end $$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000004',true);
do $$ begin
 if exists(select 1 from public.manufacturing_projects where id=current_setting('test.project')::uuid) or exists(select 1 from public.manufacturing_agreements where project_id=current_setting('test.project')::uuid) then raise exception 'Unrelated tenant accessed project'; end if;
end $$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select public.set_ingredient_published(current_setting('test.raw')::uuid,true);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select set_config('test.invoice_rfq',public.request_ingredient_quote(current_setting('test.buyer')::uuid,current_setting('test.raw')::uuid,2,'Kanpur',current_date+5,'Synthetic invoice order')::text,true);
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select public.quote_ingredient_request(current_setting('test.invoice_rfq')::uuid,10,5,2,current_date+3,'Synthetic invoice quote');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select public.finish_ingredient_request(current_setting('test.invoice_rfq')::uuid,1);
select set_config('test.invoice_order',(select id::text from public.ingredient_purchase_orders where rfq_id=current_setting('test.invoice_rfq')::uuid),true);
do $$ begin
 begin perform public.record_ingredient_invoice(current_setting('test.invoice_order')::uuid,'FIXTURE-1',current_date,'commercial_invoice',null,null,null,'Uttar Pradesh','Synthetic billing address','Synthetic buyer address',0,0,0,2,'Fixture evidence');
 raise exception 'Buyer registered seller invoice'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.record_ingredient_invoice(current_setting('test.invoice_order')::uuid,'FIXTURE-1',current_date,'commercial_invoice',null,null,null,'Uttar Pradesh','Synthetic billing address','Synthetic buyer address',0,0,0,3,'Fixture evidence');
 raise exception 'Mismatched tax accepted'; exception when invalid_parameter_value then null; end;
end $$;
select public.record_ingredient_invoice(current_setting('test.invoice_order')::uuid,'FIXTURE-1',current_date,'commercial_invoice',null,null,null,'Uttar Pradesh','Synthetic billing address','Synthetic buyer address',0,0,0,2,'Fixture evidence');
select public.record_ingredient_invoice(current_setting('test.invoice_order')::uuid,'FIXTURE-1',current_date,'commercial_invoice',null,null,null,'Uttar Pradesh','Synthetic billing address','Synthetic buyer address',0,0,0,2,'Fixture evidence');
do $$ begin
 if not exists(select 1 from public.ingredient_invoice_records where order_id=current_setting('test.invoice_order')::uuid and goods_inr=20 and freight_inr=5 and total_inr=27 and other_tax_inr=2) then raise exception 'Invoice arithmetic incorrect'; end if;
 begin perform public.acknowledge_ingredient_invoice(current_setting('test.invoice_order')::uuid); raise exception 'Supplier acknowledged own invoice'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select public.acknowledge_ingredient_invoice(current_setting('test.invoice_order')::uuid);
select public.acknowledge_ingredient_invoice(current_setting('test.invoice_order')::uuid);
do $$ begin
 if not exists(select 1 from public.ingredient_invoice_records where order_id=current_setting('test.invoice_order')::uuid and acknowledged_at is not null) then raise exception 'Receipt not recorded'; end if;
end $$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000004',true);
do $$ begin
 if exists(select 1 from public.ingredient_invoice_records where order_id=current_setting('test.invoice_order')::uuid) then raise exception 'Invoice leaked to unrelated tenant'; end if;
end $$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select public.save_private_label_draft(current_setting('test.project')::uuid,0,'Fixture Brand','Fixture finished',250,'Synthetic pouch','Synthetic ingredients','Unknown pending review','Unknown pending lab test','Synthetic draft only');
select public.save_private_label_draft(current_setting('test.project')::uuid,0,'Fixture Brand','Fixture finished',250,'Synthetic pouch','Synthetic ingredients','Unknown pending review','Unknown pending lab test','Synthetic draft only');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000002',true);
select public.review_private_label_draft(current_setting('test.project')::uuid,1,'changes_requested','Synthetic feedback');
select public.review_private_label_draft(current_setting('test.project')::uuid,1,'changes_requested','Synthetic feedback');
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000001',true);
select public.save_private_label_draft(current_setting('test.project')::uuid,1,'Fixture Brand','Fixture finished',500,'Synthetic pouch','Synthetic ingredients','Unknown pending review','Unknown pending lab test','Synthetic revised draft');
do $$ begin
 if (select count(*) from public.private_label_drafts where project_id=current_setting('test.project')::uuid)<>2 or (select count(*) from public.private_label_draft_reviews where project_id=current_setting('test.project')::uuid)<>1 then raise exception 'Draft replay or review history incorrect';end if;
end $$;
select set_config('request.jwt.claim.sub','d9060000-0000-4000-8000-000000000004',true);
do $$ begin
 if exists(select 1 from public.private_label_drafts where project_id=current_setting('test.project')::uuid) or exists(select 1 from public.private_label_draft_reviews where project_id=current_setting('test.project')::uuid) then raise exception 'Private label leaked';end if;
end $$;

reset role;
select 'manufacturing, mode and invoice assertions passed' as result;
rollback;
