-- One mutually confirmed external agreement and one whole-output schedule per selected project.
create table public.manufacturing_agreements (
 project_id uuid primary key references public.manufacturing_projects(id),
 revision integer not null check(revision>0), quote_revision integer not null,
 reference text not null check(char_length(btrim(reference)) between 3 and 120),
 terms text not null check(char_length(btrim(terms)) between 10 and 2000),
 buyer_confirmed_by uuid not null references auth.users(id), buyer_confirmed_at timestamptz not null default now(),
 maker_confirmed_by uuid references auth.users(id), maker_confirmed_at timestamptz,
 foreign key(project_id,quote_revision) references public.manufacturing_quotes(project_id,revision),
 check((maker_confirmed_by is null)=(maker_confirmed_at is null))
);
create table public.manufacturing_schedules (
 project_id uuid primary key references public.manufacturing_agreements(project_id),
 bom_revision integer not null, output_listing uuid not null references public.ingredient_listings(id),
 planned_date date not null check(isfinite(planned_date)),
 planned_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
 output_lot_id uuid unique references public.ingredient_processing_runs(output_lot_id),
 actual_inputs jsonb, actual_output_kg numeric(12,3), actual_batch text, actual_expiry date, actual_note text, completed_at timestamptz,
 foreign key(project_id,bom_revision) references public.manufacturing_bom_versions(project_id,revision),
 check((output_lot_id is null and actual_inputs is null and actual_output_kg is null and actual_batch is null and actual_expiry is null and actual_note is null and completed_at is null) or (output_lot_id is not null and actual_inputs is not null and actual_output_kg>0 and actual_batch is not null and actual_expiry is not null and actual_note is not null and completed_at is not null))
);
alter table public.manufacturing_agreements enable row level security;
alter table public.manufacturing_schedules enable row level security;
revoke all on public.manufacturing_agreements,public.manufacturing_schedules from public,anon,authenticated;
grant select on public.manufacturing_agreements,public.manufacturing_schedules to authenticated;
create policy agreement_participants on public.manufacturing_agreements for select to authenticated using (exists(select 1 from public.manufacturing_projects p where p.id=project_id));
create policy schedule_maker on public.manufacturing_schedules for select to authenticated using ((select food_identity.verified_actor_email()) is not null and exists(select 1 from public.manufacturing_projects p join public.organisation_memberships m on m.organisation_id=p.manufacturer_id where p.id=project_id and m.user_id=(select auth.uid()) and m.role in('owner','manager')));
create function food_identity.record_manufacturing_agreement(target uuid,expected_revision integer,external_reference text,agreed_terms text)
returns integer language plpgsql security definer set search_path='' as $$
declare p public.manufacturing_projects%rowtype; a public.manufacturing_agreements%rowtype; actor uuid; next_revision integer;
begin
 select * into p from public.manufacturing_projects where id=target;
 actor:=food_identity.require_team_role(p.buyer_id,array['owner']);
 perform 1 from public.organisations where id in(p.buyer_id,p.manufacturer_id) order by id for update;
 select * into p from public.manufacturing_projects where id=target for update;
 perform food_identity.require_team_role(p.buyer_id,array['owner']);
 if p.status<>'selected' or exists(select 1 from public.organisation_memberships where organisation_id=p.manufacturer_id and user_id=actor) then raise exception 'Independent selected buyer required' using errcode='55000'; end if;
 if expected_revision is null or expected_revision<0 or external_reference is null or char_length(btrim(external_reference)) not between 3 and 120 or agreed_terms is null or char_length(btrim(agreed_terms)) not between 10 and 2000 then raise exception 'Invalid agreement record' using errcode='22023'; end if;
 select * into a from public.manufacturing_agreements where project_id=target;
 if a.revision=expected_revision+1 and a.reference=btrim(external_reference) and a.terms=btrim(agreed_terms) then return a.revision; end if;
 if coalesce(a.revision,0)<>expected_revision or a.maker_confirmed_at is not null then raise exception 'Agreement changed or already confirmed' using errcode='55000'; end if;
 next_revision:=expected_revision+1;
 insert into public.manufacturing_agreements(project_id,revision,quote_revision,reference,terms,buyer_confirmed_by)
 values(target,next_revision,p.selected_revision,btrim(external_reference),btrim(agreed_terms),actor)
 on conflict(project_id) do update set revision=excluded.revision,reference=excluded.reference,terms=excluded.terms,buyer_confirmed_by=excluded.buyer_confirmed_by,buyer_confirmed_at=now();
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,'manufacturing.agreement_recorded');
 return next_revision;
end $$;
create function food_identity.confirm_manufacturing_agreement(target uuid,expected_revision integer)
returns void language plpgsql security definer set search_path='' as $$
declare p public.manufacturing_projects%rowtype; a public.manufacturing_agreements%rowtype; actor uuid;
begin
 select * into p from public.manufacturing_projects where id=target;
 actor:=food_identity.require_team_role(p.manufacturer_id,array['owner']);
 perform 1 from public.organisations where id in(p.buyer_id,p.manufacturer_id) order by id for update;
 select * into p from public.manufacturing_projects where id=target for update;
 perform food_identity.require_team_role(p.manufacturer_id,array['owner']);
 select * into a from public.manufacturing_agreements where project_id=target;
 if not found or p.status<>'selected' or a.revision is distinct from expected_revision or exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Current independent agreement required' using errcode='55000'; end if;
 if a.maker_confirmed_at is not null then return; end if;
 if not food_identity.supplier_is_eligible(p.manufacturer_id) then raise exception 'Manufacturer evidence is no longer eligible' using errcode='55000'; end if;
 update public.manufacturing_agreements set maker_confirmed_by=actor,maker_confirmed_at=now() where project_id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.manufacturer_id,actor,'manufacturing.agreement_confirmed');
end $$;
create function food_identity.schedule_manufacturing(target uuid,plan_revision integer,output_product uuid,production_date date)
returns void language plpgsql security definer set search_path='' as $$
declare p public.manufacturing_projects%rowtype; s public.manufacturing_schedules%rowtype; actor uuid;
begin
 select * into p from public.manufacturing_projects where id=target;
 actor:=food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 perform 1 from public.organisations where id=p.manufacturer_id for update;
 select * into p from public.manufacturing_projects where id=target for update;
 perform food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent manufacturer required' using errcode='42501'; end if;
 select * into s from public.manufacturing_schedules where project_id=target;
 if found then
 if s.bom_revision=plan_revision and s.output_listing=output_product and s.planned_date=production_date then return; end if;
 raise exception 'Schedule already recorded' using errcode='55000'; end if;
 if p.status<>'selected' or not exists(select 1 from public.manufacturing_agreements where project_id=target and maker_confirmed_at is not null) or not food_identity.supplier_is_eligible(p.manufacturer_id) then raise exception 'Confirmed agreement and eligible manufacturer required' using errcode='55000'; end if;
 if production_date is null or not isfinite(production_date) or production_date<(now() at time zone 'Asia/Kolkata')::date or production_date>p.needed_by or plan_revision is distinct from (select max(revision) from public.manufacturing_bom_versions where project_id=target) or not exists(select 1 from public.ingredient_listings where id=output_product and organisation_id=p.manufacturer_id and lower(btrim(name))=lower(btrim(p.product))) then raise exception 'Current BOM, owned matching output and valid date required' using errcode='22023'; end if;
 insert into public.manufacturing_schedules(project_id,bom_revision,output_listing,planned_date,planned_by) values(target,plan_revision,output_product,production_date,actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.manufacturer_id,actor,'manufacturing.scheduled');
end $$;
create function food_identity.complete_manufacturing_run(target uuid,batch text,output_kg numeric,expiry date,process_note text,inputs jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.manufacturing_projects%rowtype; s public.manufacturing_schedules%rowtype; plan public.manufacturing_bom_versions%rowtype; actor uuid; part record; lot_listing uuid; planned jsonb; actual jsonb:='{}'; output_id uuid; current_weight numeric;
begin
 select * into p from public.manufacturing_projects where id=target;
 actor:=food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 perform 1 from public.organisations where id=p.manufacturer_id for update;
 perform food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent manufacturer required' using errcode='42501'; end if;
 select * into s from public.manufacturing_schedules where project_id=target for update;
 if not found then raise exception 'Schedule required' using errcode='55000'; end if;
 if s.output_lot_id is not null then
 if s.actual_batch=upper(btrim(batch)) and s.actual_output_kg=output_kg and s.actual_expiry=expiry and s.actual_note=btrim(process_note) and s.actual_inputs=inputs then return s.output_lot_id; end if;
 raise exception 'Run already completed' using errcode='55000'; end if;
 if not food_identity.supplier_is_eligible(p.manufacturer_id) or s.planned_date>(now() at time zone 'Asia/Kolkata')::date then raise exception 'Eligible scheduled manufacturer required' using errcode='55000'; end if;
 select * into plan from public.manufacturing_bom_versions where project_id=target and revision=s.bom_revision;
 if output_kg is null or output_kg<=0 or output_kg>plan.expected_output_kg or output_kg<>round(output_kg,3) or jsonb_typeof(inputs) is distinct from 'object' or expiry is null or not isfinite(expiry) or expiry<(now() at time zone 'Asia/Kolkata')::date then raise exception 'Invalid actual output' using errcode='22023'; end if;
 if (select count(*) from jsonb_each(inputs)) not between 1 and 12 then raise exception 'One to twelve input batches required' using errcode='22023'; end if;
 for part in select key::uuid lot_id,value::numeric weight from jsonb_each_text(inputs) loop
 select l.listing_id into lot_listing from public.ingredient_stock_lots l join public.ingredient_listings i on i.id=l.listing_id where l.id=part.lot_id and i.organisation_id=p.manufacturer_id and l.best_before>=(now() at time zone 'Asia/Kolkata')::date;
 if not found or part.weight is null or part.weight<=0 or part.weight>=1000000000 or part.weight<>round(part.weight,3) then raise exception 'Invalid input batch' using errcode='22023'; end if;
 current_weight:=coalesce((actual->>lot_listing::text)::numeric,0)+part.weight;
 actual:=jsonb_set(actual,array[lot_listing::text],to_jsonb(current_weight));
 end loop;
 for planned in select value from jsonb_array_elements(plan.materials) loop
 if (actual->>(planned->>'listing'))::numeric is distinct from (planned->>'kg')::numeric then raise exception 'Actual materials must match scheduled BOM' using errcode='22023'; end if;
 actual:=actual-(planned->>'listing');
 end loop;
 if actual<>'{}'::jsonb then raise exception 'Unplanned input material' using errcode='22023'; end if;
 output_id:=food_identity.record_ingredient_processing(s.output_listing,batch,output_kg,expiry,process_note,inputs);
 update public.manufacturing_schedules set output_lot_id=output_id,actual_inputs=inputs,actual_output_kg=output_kg,actual_batch=upper(btrim(batch)),actual_expiry=expiry,actual_note=btrim(process_note),completed_at=now() where project_id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.manufacturer_id,actor,'manufacturing.run_completed');
 return output_id;
end $$;
create function public.record_manufacturing_agreement(target uuid,expected_revision integer,external_reference text,agreed_terms text) returns integer language sql set search_path='' as $$select food_identity.record_manufacturing_agreement(target,expected_revision,external_reference,agreed_terms)$$;
create function public.confirm_manufacturing_agreement(target uuid,expected_revision integer) returns void language sql set search_path='' as $$select food_identity.confirm_manufacturing_agreement(target,expected_revision)$$;
create function public.schedule_manufacturing(target uuid,plan_revision integer,output_product uuid,production_date date) returns void language sql set search_path='' as $$select food_identity.schedule_manufacturing(target,plan_revision,output_product,production_date)$$;
create function public.complete_manufacturing_run(target uuid,batch text,output_kg numeric,expiry date,process_note text,inputs jsonb) returns uuid language sql set search_path='' as $$select food_identity.complete_manufacturing_run(target,batch,output_kg,expiry,process_note,inputs)$$;
revoke all on function public.record_manufacturing_agreement(uuid,integer,text,text),food_identity.record_manufacturing_agreement(uuid,integer,text,text),public.confirm_manufacturing_agreement(uuid,integer),food_identity.confirm_manufacturing_agreement(uuid,integer),public.schedule_manufacturing(uuid,integer,uuid,date),food_identity.schedule_manufacturing(uuid,integer,uuid,date),public.complete_manufacturing_run(uuid,text,numeric,date,text,jsonb),food_identity.complete_manufacturing_run(uuid,text,numeric,date,text,jsonb) from public,anon,authenticated;
grant execute on function public.record_manufacturing_agreement(uuid,integer,text,text),food_identity.record_manufacturing_agreement(uuid,integer,text,text),public.confirm_manufacturing_agreement(uuid,integer),food_identity.confirm_manufacturing_agreement(uuid,integer),public.schedule_manufacturing(uuid,integer,uuid,date),food_identity.schedule_manufacturing(uuid,integer,uuid,date),public.complete_manufacturing_run(uuid,text,numeric,date,text,jsonb),food_identity.complete_manufacturing_run(uuid,text,numeric,date,text,jsonb) to authenticated;
