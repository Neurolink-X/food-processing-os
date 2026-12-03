-- Manufacturer-internal material planning. A plan is not a production release or stock reservation.
create table public.manufacturing_bom_versions (
 project_id uuid not null references public.manufacturing_projects(id),
 revision integer not null check(revision>0),
 expected_output_kg numeric(12,3) not null check(expected_output_kg>0),
 materials jsonb not null check(jsonb_typeof(materials)='array'),
 input_kg numeric(15,3) not null check(input_kg>=expected_output_kg),
 planned_material_cost numeric(24,2) not null check(planned_material_cost>=0),
 note text not null check(char_length(btrim(note)) between 3 and 1000),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 primary key(project_id,revision)
);
alter table public.manufacturing_bom_versions enable row level security;
revoke all on public.manufacturing_bom_versions from public,anon,authenticated;
grant select on public.manufacturing_bom_versions to authenticated;
create policy maker_internal_bom on public.manufacturing_bom_versions for select to authenticated using (
 (select food_identity.verified_actor_email()) is not null and exists(
 select 1 from public.manufacturing_projects p join public.organisation_memberships m on m.organisation_id=p.manufacturer_id
 where p.id=project_id and m.user_id=(select auth.uid()) and m.role in('owner','manager'))
);
create function food_identity.record_manufacturing_bom(target uuid,expected_revision integer,output_kg numeric,parts jsonb,plan_note text)
returns integer language plpgsql security definer set search_path='' as $$
declare p public.manufacturing_projects%rowtype; actor uuid; latest integer; prev public.manufacturing_bom_versions%rowtype;
 item jsonb; listing uuid; weight numeric; price numeric; total_weight numeric:=0; total_cost numeric:=0; seen uuid[]:='{}';
 canonical jsonb:='[]';
begin
 select * into p from public.manufacturing_projects where id=target;
 actor:=food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 perform 1 from public.organisations where id=p.manufacturer_id for update;
 select * into p from public.manufacturing_projects where id=target for update;
 perform food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 if p.status<>'selected' or exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent selected manufacturer required' using errcode='55000'; end if;
 if expected_revision is null or expected_revision<0 or output_kg is null or output_kg<>p.quantity_kg or jsonb_typeof(parts) is distinct from 'array' or plan_note is null or char_length(btrim(plan_note)) not between 3 and 1000 then raise exception 'Invalid plan' using errcode='22023'; end if;
 if jsonb_array_length(parts) not between 1 and 12 then raise exception 'One to twelve materials required' using errcode='22023'; end if;
 for item in select value from jsonb_array_elements(parts) loop
  listing:=(item->>'listing')::uuid;weight:=(item->>'kg')::numeric;price:=(item->>'cost_per_kg')::numeric;
  if listing is null or listing=any(seen) or weight is null or weight<=0 or weight>=1000000000 or weight<>round(weight,3)
  or price is null or price<0 or price>=10000000000 or price<>round(price,2)
  or not exists(select 1 from public.ingredient_listings where id=listing and organisation_id=p.manufacturer_id) then raise exception 'Invalid or foreign material' using errcode='22023'; end if;
  seen:=array_append(seen,listing);
  total_weight:=total_weight+weight;total_cost:=total_cost+weight*price;
  canonical:=canonical||jsonb_build_array(jsonb_build_object('listing',listing,'kg',weight,'cost_per_kg',price));
 end loop;
 if total_weight<output_kg then raise exception 'Planned output exceeds input' using errcode='22023'; end if;
 select * into prev from public.manufacturing_bom_versions where project_id=target order by revision desc limit 1;
 latest:=coalesce(prev.revision,0);
 if latest=expected_revision+1 and prev.materials=canonical and prev.expected_output_kg=output_kg and prev.note=btrim(plan_note) then return latest; end if;
 if latest<>expected_revision then raise exception 'Reload current plan revision' using errcode='55000'; end if;
 insert into public.manufacturing_bom_versions(project_id,revision,expected_output_kg,materials,input_kg,planned_material_cost,note,created_by)
 values(target,latest+1,output_kg,canonical,total_weight,round(total_cost,2),btrim(plan_note),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.manufacturer_id,actor,'manufacturing.bom_planned');
 return latest+1;
end $$;
create function public.record_manufacturing_bom(target uuid,expected_revision integer,output_kg numeric,parts jsonb,plan_note text)
returns integer language sql set search_path='' as $$select food_identity.record_manufacturing_bom(target,expected_revision,output_kg,parts,plan_note)$$;
revoke all on function public.record_manufacturing_bom(uuid,integer,numeric,jsonb,text),food_identity.record_manufacturing_bom(uuid,integer,numeric,jsonb,text) from public,anon,authenticated;
grant execute on function public.record_manufacturing_bom(uuid,integer,numeric,jsonb,text),food_identity.record_manufacturing_bom(uuid,integer,numeric,jsonb,text) to authenticated;
