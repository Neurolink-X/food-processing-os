-- Preserve legacy order-level observations and add exact per-shipment evidence.
alter table public.ingredient_shipment_parts add constraint shipment_part_order_unique unique(id,order_id);
alter table public.ingredient_shipment_observations add column part_id uuid,
 add constraint observation_part_order_fk foreign key(part_id,order_id) references public.ingredient_shipment_parts(id,order_id);
create index ingredient_observation_part_idx on public.ingredient_shipment_observations(part_id,observed_at desc) where part_id is not null;
create function food_identity.require_split_observation_part() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.part_id is null and exists(select 1 from public.ingredient_shipment_parts where order_id=new.order_id) then
 raise exception 'Select an individual shipment for new observations' using errcode='55000';end if;
 return new;
end $$;
revoke all on function food_identity.require_split_observation_part() from public,anon,authenticated;
create trigger split_observation_part_guard before insert on public.ingredient_shipment_observations for each row execute function food_identity.require_split_observation_part();
create function food_identity.record_part_shipment_observation(event_key uuid,target_order uuid,target_part uuid,kind text,observed timestamptz,place text,evidence text,details text,temperature numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;s public.ingredient_shipment_parts%rowtype;old public.ingredient_shipment_observations%rowtype;actor uuid;
begin
 select * into p from public.ingredient_purchase_orders where id=target_order;
 actor:=food_identity.require_team_role(p.supplier_id,array['owner','manager']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.supplier_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501';end if;
 select * into s from public.ingredient_shipment_parts where id=target_part and order_id=target_order for update;
 if not found then raise exception 'Actual individual dispatch required' using errcode='55000';end if;
 if event_key is null or kind is null or kind not in('in_transit','delay','out_for_delivery','temperature','exception') or observed is null or not isfinite(observed) or observed<s.dispatched_at or observed>now() or (kind='temperature')<>(temperature is not null) or (temperature is not null and (temperature not between -100 and 100 or temperature<>round(temperature,2))) then raise exception 'Invalid shipment observation' using errcode='22023';end if;
 select * into old from public.ingredient_shipment_observations where id=event_key;
 if found then
 if old.order_id=target_order and old.part_id=target_part and old.event_type=kind and old.observed_at=observed and old.location_note=btrim(place) and old.evidence_reference=btrim(evidence) and old.note=btrim(details) and old.temperature_c is not distinct from temperature then return event_key;end if;
 raise exception 'Observation key unavailable' using errcode='22023';end if;
 if s.delivered_at is not null then raise exception 'Shipment already received' using errcode='55000';end if;
 insert into public.ingredient_shipment_observations(id,order_id,part_id,event_type,observed_at,location_note,evidence_reference,note,temperature_c,created_by) values(event_key,target_order,target_part,kind,observed,btrim(place),btrim(evidence),btrim(details),temperature,actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,actor,'ingredient.part_observation_recorded');
 return event_key;
end $$;
create function public.record_part_shipment_observation(event_key uuid,target_order uuid,target_part uuid,kind text,observed timestamptz,place text,evidence text,details text,temperature numeric)
returns uuid language sql set search_path='' as $$select food_identity.record_part_shipment_observation(event_key,target_order,target_part,kind,observed,place,evidence,details,temperature)$$;
revoke all on function public.record_part_shipment_observation(uuid,uuid,uuid,text,timestamptz,text,text,text,numeric),food_identity.record_part_shipment_observation(uuid,uuid,uuid,text,timestamptz,text,text,text,numeric) from public,anon,authenticated;
grant execute on function public.record_part_shipment_observation(uuid,uuid,uuid,text,timestamptz,text,text,text,numeric),food_identity.record_part_shipment_observation(uuid,uuid,uuid,text,timestamptz,text,text,text,numeric) to authenticated;
