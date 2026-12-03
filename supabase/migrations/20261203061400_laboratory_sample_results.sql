-- Structured laboratory evidence and corrective-action workflow; never automatically releases stock.
create table public.laboratory_samples(
 id uuid primary key,request_id uuid not null references public.industry_service_requests(id),
 sample_code text not null check(sample_code~'^[A-Z0-9][A-Z0-9_-]{1,79}$'),
 batch_reference text not null check(char_length(batch_reference) between 2 and 120),
 collection_note text not null check(char_length(collection_note) between 5 and 1000),
 collected_at timestamptz not null,registered_by uuid not null references auth.users(id),
 received_at timestamptz,received_by uuid references auth.users(id),intake_evidence text,
 unique(request_id,sample_code),
 check((received_at is null and received_by is null and intake_evidence is null) or (received_at is not null and received_by is not null and received_at>=collected_at and char_length(intake_evidence) between 3 and 500))
);
create table public.laboratory_results(
 id uuid primary key,sample_id uuid not null references public.laboratory_samples(id),
 analyte text not null check(char_length(analyte) between 2 and 120),method text not null check(char_length(method) between 3 and 200),
 measured_value numeric(20,8) not null,unit text not null check(char_length(unit) between 1 and 40),
 lower_limit numeric(20,8),upper_limit numeric(20,8),report_reference text not null check(char_length(report_reference) between 3 and 150),
 tested_at timestamptz not null,reported_by uuid not null references auth.users(id),reported_at timestamptz not null default now(),
 outcome text generated always as (case when lower_limit is null and upper_limit is null then 'unassessed' when (lower_limit is not null and measured_value<lower_limit) or (upper_limit is not null and measured_value>upper_limit) then 'outside_limit' else 'within_limit' end) stored,
 check(lower_limit is null or upper_limit is null or lower_limit<=upper_limit)
);
create table public.laboratory_corrective_actions(
 result_id uuid primary key references public.laboratory_results(id),
 cause text not null check(char_length(cause) between 5 and 1000),
 action_plan text not null check(char_length(action_plan) between 5 and 1000),
 due_on date not null check(isfinite(due_on)),opened_by uuid not null references auth.users(id),
 opened_at timestamptz not null default now(),
 evidence text,completed_by uuid references auth.users(id),completed_at timestamptz,
 verification_note text,verified_by uuid references auth.users(id),verified_at timestamptz,
 check((completed_at is null and evidence is null and completed_by is null) or (completed_at is not null and completed_by is not null and char_length(evidence) between 5 and 1000)),
 check((verified_at is null and verified_by is null and verification_note is null) or (verified_at is not null and completed_at is not null and verified_by is not null and verified_by<>completed_by and char_length(verification_note) between 5 and 1000))
);
create index laboratory_sample_request_idx on public.laboratory_samples(request_id,sample_code);
create index laboratory_result_sample_idx on public.laboratory_results(sample_id,reported_at);
alter table public.laboratory_samples enable row level security;
alter table public.laboratory_results enable row level security;
alter table public.laboratory_corrective_actions enable row level security;
revoke all on public.laboratory_samples,public.laboratory_results,public.laboratory_corrective_actions from public,anon,authenticated;
grant select on public.laboratory_samples,public.laboratory_results,public.laboratory_corrective_actions to authenticated;
create policy laboratory_sample_participants on public.laboratory_samples for select to authenticated using(exists(select 1 from public.industry_service_requests r where r.id=request_id));
create policy laboratory_result_participants on public.laboratory_results for select to authenticated using(exists(select 1 from public.laboratory_samples s where s.id=sample_id));
create policy laboratory_capa_participants on public.laboratory_corrective_actions for select to authenticated using(exists(select 1 from public.laboratory_results r where r.id=result_id));

create function food_identity.laboratory_actor(target uuid,provider boolean,owner_only boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.industry_service_requests%rowtype;org uuid;actor uuid;
begin
 select * into p from public.industry_service_requests where id=target;
 if not found or p.kind<>'laboratory' then raise exception 'Laboratory request required' using errcode='55000';end if;
 org:=case when provider then p.provider_id else p.buyer_id end;
 actor:=food_identity.require_team_role(org,case when owner_only then array['owner'] else array['owner','manager'] end);
 perform 1 from public.organisations where id in(p.buyer_id,p.provider_id) order by id for update;
 perform food_identity.require_team_role(org,case when owner_only then array['owner'] else array['owner','manager'] end);
 if exists(select 1 from public.organisation_memberships where organisation_id=case when provider then p.buyer_id else p.provider_id end and user_id=actor) then raise exception 'Independent participant required' using errcode='42501';end if;
 return actor;
end $$;
revoke all on function food_identity.laboratory_actor(uuid,boolean,boolean) from public,anon,authenticated;
create function food_identity.register_laboratory_sample(target uuid,sample_key uuid,code text,batch text,collected timestamptz,details text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid;s public.laboratory_samples%rowtype;p public.industry_service_requests%rowtype;
begin
 actor:=food_identity.laboratory_actor(target,false);
 select * into p from public.industry_service_requests where id=target;
 if sample_key is null or collected is null or not isfinite(collected) or collected>now() or code is null or batch is null or details is null then raise exception 'Valid sample evidence required' using errcode='22023';end if;
 select * into s from public.laboratory_samples where id=sample_key;
 if found then
 if s.request_id=target and s.sample_code=upper(btrim(code)) and s.batch_reference=btrim(batch) and s.collected_at=collected and s.collection_note=btrim(details) then return sample_key;end if;
 raise exception 'Sample key already used' using errcode='22023';end if;
 if p.status not in('accepted','received') or not food_identity.service_offer_eligible(p.offer_id) then raise exception 'Accepted eligible lab request required' using errcode='55000';end if;
 if (select count(*) from public.laboratory_samples where request_id=target)>=p.quantity then raise exception 'Requested sample count exceeded' using errcode='55000';end if;
 insert into public.laboratory_samples(id,request_id,sample_code,batch_reference,collection_note,collected_at,registered_by) values(sample_key,target,upper(btrim(code)),btrim(batch),btrim(details),collected,actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,'laboratory.sample_registered');
 return sample_key;
end $$;
create function food_identity.receive_laboratory_sample(sample_key uuid,received timestamptz,evidence text)
returns void language plpgsql security definer set search_path='' as $$
declare s public.laboratory_samples%rowtype;p public.industry_service_requests%rowtype;actor uuid;
begin
 select * into s from public.laboratory_samples where id=sample_key;
 actor:=food_identity.laboratory_actor(s.request_id,true);
 select * into s from public.laboratory_samples where id=sample_key for update;
 select * into p from public.industry_service_requests where id=s.request_id;
 if received is null or not isfinite(received) or received<s.collected_at or received>now() or evidence is null or char_length(btrim(evidence)) not between 3 and 500 then raise exception 'Valid intake evidence required' using errcode='22023';end if;
 if s.received_at is not null then
 if s.received_at=received and s.intake_evidence=btrim(evidence) then return;end if;
 raise exception 'Sample receipt already recorded' using errcode='55000';end if;
 if p.status<>'received' or not food_identity.service_offer_eligible(p.offer_id) then raise exception 'Eligible received service required' using errcode='55000';end if;
 update public.laboratory_samples set received_at=received,received_by=actor,intake_evidence=btrim(evidence) where id=sample_key;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.provider_id,actor,'laboratory.sample_received');
end $$;
create function food_identity.record_laboratory_result(sample_key uuid,result_key uuid,test_name text,test_method text,reading numeric,reading_unit text,min_value numeric,max_value numeric,tested timestamptz,report text)
returns uuid language plpgsql security definer set search_path='' as $$
declare s public.laboratory_samples%rowtype;p public.industry_service_requests%rowtype;r public.laboratory_results%rowtype;actor uuid;
begin
 select * into s from public.laboratory_samples where id=sample_key;
 actor:=food_identity.laboratory_actor(s.request_id,true);
 select * into s from public.laboratory_samples where id=sample_key;
 select * into p from public.industry_service_requests where id=s.request_id;
 if result_key is null or reading is null or reading::text in('NaN','Infinity','-Infinity') or abs(reading)>=1e12 or reading<>round(reading,8) or (min_value is not null and (min_value::text in('NaN','Infinity','-Infinity') or abs(min_value)>=1e12 or min_value<>round(min_value,8))) or (max_value is not null and (max_value::text in('NaN','Infinity','-Infinity') or abs(max_value)>=1e12 or max_value<>round(max_value,8))) or (min_value is not null and max_value is not null and min_value>max_value) or tested is null or not isfinite(tested) or s.received_at is null or tested<s.received_at or tested>now() then raise exception 'Valid measured result and sample receipt required' using errcode='22023';end if;
 select * into r from public.laboratory_results where id=result_key;
 if found then
 if r.sample_id=sample_key and r.analyte=btrim(test_name) and r.method=btrim(test_method) and r.measured_value=reading and r.unit=btrim(reading_unit) and r.lower_limit is not distinct from min_value and r.upper_limit is not distinct from max_value and r.tested_at=tested and r.report_reference=btrim(report) then return result_key;end if;
 raise exception 'Result key already used' using errcode='22023';end if;
 if p.status<>'received' or not food_identity.service_offer_eligible(p.offer_id) then raise exception 'Eligible received laboratory request required' using errcode='55000';end if;
 insert into public.laboratory_results(id,sample_id,analyte,method,measured_value,unit,lower_limit,upper_limit,tested_at,report_reference,reported_by)
 values(result_key,sample_key,btrim(test_name),btrim(test_method),reading,btrim(reading_unit),min_value,max_value,tested,btrim(report),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.provider_id,actor,'laboratory.result_recorded');
 return result_key;
end $$;
create function food_identity.advance_laboratory_capa(result_key uuid,operation text,cause_note text,plan_note text,deadline date,evidence_note text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.laboratory_results%rowtype;p public.industry_service_requests%rowtype;x public.laboratory_corrective_actions%rowtype;target uuid;actor uuid;today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 if operation is null or operation not in('open','complete','verify') then raise exception 'Invalid action' using errcode='22023';end if;
 select * into r from public.laboratory_results where id=result_key;
 select request_id into target from public.laboratory_samples where id=r.sample_id;
 actor:=food_identity.laboratory_actor(target,operation<>'verify',operation='verify');
 select * into p from public.industry_service_requests where id=target;
 select * into x from public.laboratory_corrective_actions where result_id=result_key for update;
 if r.outcome<>'outside_limit' then raise exception 'Outside-limit result required' using errcode='55000';end if;
 if operation='open' then
 if x.result_id is not null then
 if x.cause=btrim(cause_note) and x.action_plan=btrim(plan_note) and x.due_on=deadline then return;end if;
 raise exception 'Corrective action already recorded' using errcode='55000';end if;
 if deadline is null or not isfinite(deadline) or deadline<today or deadline>today+365 then raise exception 'Valid action deadline required' using errcode='22023';end if;
 insert into public.laboratory_corrective_actions(result_id,cause,action_plan,due_on,opened_by) values(result_key,btrim(cause_note),btrim(plan_note),deadline,actor);
 elsif operation='complete' then
 if x.result_id is null then raise exception 'Open action required' using errcode='55000';end if;
 if x.completed_at is not null then
 if x.evidence=btrim(evidence_note) then return;end if;
 raise exception 'Action already completed' using errcode='55000';end if;
 if evidence_note is null or char_length(btrim(evidence_note)) not between 5 and 1000 then raise exception 'Completion evidence required' using errcode='22023';end if;
 update public.laboratory_corrective_actions set evidence=btrim(evidence_note),completed_by=actor,completed_at=now() where result_id=result_key;
 else
 if x.completed_at is null or x.completed_by=actor then raise exception 'Independent completion verification required' using errcode='55000';end if;
 if x.verified_at is not null then
 if x.verification_note=btrim(evidence_note) then return;end if;
 raise exception 'Action already verified' using errcode='55000';end if;
 if evidence_note is null or char_length(btrim(evidence_note)) not between 5 and 1000 then raise exception 'Verification evidence required' using errcode='22023';end if;
 update public.laboratory_corrective_actions set verification_note=btrim(evidence_note),verified_by=actor,verified_at=now() where result_id=result_key;
 end if;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(case when operation='verify' then p.buyer_id else p.provider_id end,actor,'laboratory.capa_'||operation);
end $$;
-- Once a request adopts structured evidence, all recorded samples must have a result before completion.
create function food_identity.guard_laboratory_completion()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.kind='laboratory' and old.status='received' and new.status='completed' and exists(select 1 from public.laboratory_samples where request_id=new.id)
 and ((select count(*) from public.laboratory_samples where request_id=new.id)<>new.quantity or exists(select 1 from public.laboratory_samples s where s.request_id=new.id and (s.received_at is null or not exists(select 1 from public.laboratory_results r where r.sample_id=s.id)))) then raise exception 'All registered samples require intake and measured evidence' using errcode='55000';end if;
 return new;
end $$;
revoke all on function food_identity.guard_laboratory_completion() from public,anon,authenticated;
create trigger laboratory_completion_gate before update of status on public.industry_service_requests for each row execute function food_identity.guard_laboratory_completion();
create function public.register_laboratory_sample(target uuid,sample_key uuid,code text,batch text,collected timestamptz,details text) returns uuid language sql set search_path='' as $$select food_identity.register_laboratory_sample(target,sample_key,code,batch,collected,details)$$;
create function public.receive_laboratory_sample(sample_key uuid,received timestamptz,evidence text) returns void language sql set search_path='' as $$select food_identity.receive_laboratory_sample(sample_key,received,evidence)$$;
create function public.record_laboratory_result(sample_key uuid,result_key uuid,test_name text,test_method text,reading numeric,reading_unit text,min_value numeric,max_value numeric,tested timestamptz,report text) returns uuid language sql set search_path='' as $$select food_identity.record_laboratory_result(sample_key,result_key,test_name,test_method,reading,reading_unit,min_value,max_value,tested,report)$$;
create function public.advance_laboratory_capa(result_key uuid,operation text,cause_note text,plan_note text,deadline date,evidence_note text) returns void language sql set search_path='' as $$select food_identity.advance_laboratory_capa(result_key,operation,cause_note,plan_note,deadline,evidence_note)$$;
revoke all on function public.register_laboratory_sample(uuid,uuid,text,text,timestamptz,text),food_identity.register_laboratory_sample(uuid,uuid,text,text,timestamptz,text),public.receive_laboratory_sample(uuid,timestamptz,text),food_identity.receive_laboratory_sample(uuid,timestamptz,text),public.record_laboratory_result(uuid,uuid,text,text,numeric,text,numeric,numeric,timestamptz,text),food_identity.record_laboratory_result(uuid,uuid,text,text,numeric,text,numeric,numeric,timestamptz,text),public.advance_laboratory_capa(uuid,text,text,text,date,text),food_identity.advance_laboratory_capa(uuid,text,text,text,date,text) from public,anon,authenticated;
grant execute on function public.register_laboratory_sample(uuid,uuid,text,text,timestamptz,text),food_identity.register_laboratory_sample(uuid,uuid,text,text,timestamptz,text),public.receive_laboratory_sample(uuid,timestamptz,text),food_identity.receive_laboratory_sample(uuid,timestamptz,text),public.record_laboratory_result(uuid,uuid,text,text,numeric,text,numeric,numeric,timestamptz,text),food_identity.record_laboratory_result(uuid,uuid,text,text,numeric,text,numeric,numeric,timestamptz,text),public.advance_laboratory_capa(uuid,text,text,text,date,text),food_identity.advance_laboratory_capa(uuid,text,text,text,date,text) to authenticated;
