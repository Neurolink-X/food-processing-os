begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
('d53fae6a-e1c4-4c22-b2c9-8223c784a001','authenticated','authenticated','research-test-owner@example.invalid',now()),
('d53fae6a-e1c4-4c22-b2c9-8223c784a002','authenticated','authenticated','research-test-other@example.invalid',now());
set local role authenticated;
select set_config('request.jwt.claim.sub','d53fae6a-e1c4-4c22-b2c9-8223c784a001',true);
select set_config('research.org',public.create_organisation('Research test org')::text,true);
select set_config('research.entry',gen_random_uuid()::text,true);
select set_config('research.project',gen_random_uuid()::text,true);
select public.record_research_evidence(current_setting('research.entry')::uuid,current_setting('research.org')::uuid,'Test market','Synthetic source','https://example.invalid/data',current_date,'India','2026','Synthetic test finding','Synthetic method','Synthetic limitation');
select public.record_research_evidence(current_setting('research.entry')::uuid,current_setting('research.org')::uuid,'Test market','Synthetic source','https://example.invalid/data',current_date,'India','2026','Synthetic test finding','Synthetic method','Synthetic limitation');
select public.save_innovation_version(current_setting('research.project')::uuid,current_setting('research.org')::uuid,'Test concept',0,'Synthetic idea only','Synthetic experiment plan','Not tested',current_setting('research.entry')::uuid);
select public.save_innovation_version(current_setting('research.project')::uuid,current_setting('research.org')::uuid,'Test concept',0,'Synthetic idea only','Synthetic experiment plan','Not tested',current_setting('research.entry')::uuid);
select public.save_innovation_version(current_setting('research.project')::uuid,current_setting('research.org')::uuid,'Test concept',1,'Synthetic revised idea','Synthetic experiment plan','Not tested',current_setting('research.entry')::uuid);
do $$begin
 if (select count(*) from public.innovation_versions where project_id=current_setting('research.project')::uuid)<>2 then raise exception 'Revision replay failed';end if;
 if (select count(*) from public.research_evidence where id=current_setting('research.entry')::uuid)<>1 then raise exception 'Evidence replay failed';end if;
end$$;
select set_config('request.jwt.claim.sub','d53fae6a-e1c4-4c22-b2c9-8223c784a002',true);
select set_config('research.other',public.create_organisation('Other test org')::text,true);
do $$begin
 if exists(select 1 from public.research_evidence where id=current_setting('research.entry')::uuid) or exists(select 1 from public.innovation_versions where project_id=current_setting('research.project')::uuid) then raise exception 'Cross-tenant visibility';end if;
 begin perform public.save_innovation_version(gen_random_uuid(),current_setting('research.other')::uuid,'Other test',0,'Synthetic other idea','Synthetic experiment plan','Not tested',current_setting('research.entry')::uuid);raise exception 'Cross-tenant evidence accepted';exception when invalid_parameter_value then null;end;
end$$;
reset role;
select 'research lifecycle assertions passed' as result;
rollback;
