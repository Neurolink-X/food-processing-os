-- Actual shipment observations, never invented GPS, carrier booking or quality clearance.
create table public.ingredient_shipment_observations(
 id uuid primary key,order_id uuid not null references public.ingredient_shipments(order_id),
 event_type text not null check(event_type in('in_transit','delay','out_for_delivery','temperature','exception')),
 observed_at timestamptz not null check(isfinite(observed_at)),
 location_note text not null check(char_length(btrim(location_note)) between 2 and 200),
 evidence_reference text not null check(char_length(btrim(evidence_reference)) between 3 and 150),
 note text not null check(char_length(btrim(note)) between 5 and 1000),
 temperature_c numeric(5,2) check(temperature_c between -100 and 100),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 check((event_type='temperature')=(temperature_c is not null))
);
create index ingredient_shipment_observation_idx on public.ingredient_shipment_observations(order_id,observed_at desc,id);
alter table public.ingredient_shipment_observations enable row level security;
revoke all on public.ingredient_shipment_observations from public,anon,authenticated;
grant select on public.ingredient_shipment_observations to authenticated;
create policy shipment_observation_participants on public.ingredient_shipment_observations for select to authenticated using(exists(select 1 from public.ingredient_shipments s where s.order_id=ingredient_shipment_observations.order_id));
create function food_identity.record_shipment_observation(event_key uuid,target_order uuid,kind text,observed timestamptz,place text,evidence text,details text,temperature numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;s public.ingredient_shipments%rowtype;old public.ingredient_shipment_observations%rowtype;actor uuid;
begin
 select * into p from public.ingredient_purchase_orders where id=target_order;
 actor:=food_identity.require_team_role(p.supplier_id,array['owner','manager']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.supplier_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501';end if;
 select * into s from public.ingredient_shipments where order_id=target_order for update;
 if not found then raise exception 'Actual dispatch required' using errcode='55000';end if;
 if event_key is null or kind is null or kind not in('in_transit','delay','out_for_delivery','temperature','exception') or observed is null or not isfinite(observed) or observed<s.dispatched_at or observed>now() or (kind='temperature')<>(temperature is not null) or (temperature is not null and (temperature not between -100 and 100 or temperature<>round(temperature,2))) then raise exception 'Invalid shipment observation' using errcode='22023';end if;
 select * into old from public.ingredient_shipment_observations where id=event_key;
 if found then
 if old.order_id=target_order and old.event_type=kind and old.observed_at=observed and old.location_note=btrim(place) and old.evidence_reference=btrim(evidence) and old.note=btrim(details) and old.temperature_c is not distinct from temperature then return event_key;end if;
 raise exception 'Observation key unavailable' using errcode='22023';end if;
 if s.delivered_at is not null then raise exception 'Shipment already received' using errcode='55000';end if;
 insert into public.ingredient_shipment_observations(id,order_id,event_type,observed_at,location_note,evidence_reference,note,temperature_c,created_by) values(event_key,target_order,kind,observed,btrim(place),btrim(evidence),btrim(details),temperature,actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.supplier_id,actor,'ingredient.shipment_observation_recorded');
 return event_key;
end $$;
create function public.record_shipment_observation(event_key uuid,target_order uuid,kind text,observed timestamptz,place text,evidence text,details text,temperature numeric)
returns uuid language sql set search_path='' as $$select food_identity.record_shipment_observation(event_key,target_order,kind,observed,place,evidence,details,temperature)$$;
revoke all on function public.record_shipment_observation(uuid,uuid,text,timestamptz,text,text,text,numeric),food_identity.record_shipment_observation(uuid,uuid,text,timestamptz,text,text,text,numeric) from public,anon,authenticated;
grant execute on function public.record_shipment_observation(uuid,uuid,text,timestamptz,text,text,text,numeric),food_identity.record_shipment_observation(uuid,uuid,text,timestamptz,text,text,text,numeric) to authenticated;
