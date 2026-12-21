-- Link claims to real dispatched parts; existing order-wide cases remain immutable history.
alter table public.ingredient_order_cases add column part_id uuid,
 add constraint order_case_part_fk foreign key(part_id,order_id) references public.ingredient_shipment_parts(id,order_id);
create index ingredient_case_part_idx on public.ingredient_order_cases(part_id) where part_id is not null;
create function food_identity.guard_part_claim()
returns trigger language plpgsql security definer set search_path='' as $$
declare ceiling numeric; committed numeric;
begin
 if TG_OP='INSERT' then
  if new.part_id is null and new.category in ('damage','short_delivery') and exists(select 1 from public.ingredient_shipment_parts where order_id=new.order_id) then raise exception 'Select affected shipment' using errcode='55000';end if;
  return new;
 end if;
 if new.part_id is distinct from old.part_id then raise exception 'Case shipment is immutable' using errcode='55000';end if;
 if new.part_id is not null and new.refund_amount_inr is not null and old.refund_amount_inr is null then
  -- Conservative pro-rata ceiling on paid order total. Existing order-wide credit cap remains active.
  select trunc(p.landed_total_inr*s.quantity_kg/p.quantity_kg,2) into ceiling
  from public.ingredient_purchase_orders p join public.ingredient_shipment_parts s on s.order_id=p.id
  where p.id=new.order_id and s.id=new.part_id;
  select coalesce(sum(refund_amount_inr),0) into committed from public.ingredient_order_cases where part_id=new.part_id and id<>new.id;
  if ceiling is null or committed+new.refund_amount_inr>ceiling then raise exception 'Refund exceeds shipment share of original order' using errcode='55000';end if;
 end if;
 return new;
end $$;
revoke all on function food_identity.guard_part_claim() from public,anon,authenticated;
create trigger ingredient_part_claim_gate before insert or update on public.ingredient_order_cases for each row execute function food_identity.guard_part_claim();
create function food_identity.open_ingredient_part_case(target_order uuid,target_part uuid,case_key uuid,kind text,details text)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.ingredient_purchase_orders%rowtype;actor uuid;
begin
 select * into p from public.ingredient_purchase_orders where id=target_order;
 actor:=food_identity.require_team_role(p.buyer_id,array['owner']);
 perform 1 from public.organisations where id=p.supplier_id for update;
 perform food_identity.require_team_role(p.buyer_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=p.supplier_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501';end if;
 if case_key is null or kind is null or kind not in('delay','damage','short_delivery','other') or details is null or char_length(btrim(details)) not between 5 and 1000 then raise exception 'Valid shipment claim details required' using errcode='22023';end if;
 if not exists(select 1 from public.ingredient_shipment_parts where id=target_part and order_id=target_order) then raise exception 'Affected shipment unavailable' using errcode='55000';end if;
 insert into public.ingredient_order_cases(id,order_id,supplier_id,part_id,category,description,opened_by)
 values(case_key,target_order,p.supplier_id,target_part,kind,btrim(details),actor) on conflict(id) do nothing;
 if found then insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,'ingredient.part_case_opened');
 elsif not exists(select 1 from public.ingredient_order_cases where id=case_key and order_id=target_order and part_id=target_part and category=kind and description=btrim(details) and opened_by=actor) then raise exception 'Case key already used' using errcode='22023';end if;
 return case_key;
end $$;
create function public.open_ingredient_part_case(target_order uuid,target_part uuid,case_key uuid,kind text,details text)
returns uuid language sql set search_path='' as $$select food_identity.open_ingredient_part_case(target_order,target_part,case_key,kind,details)$$;
revoke all on function public.open_ingredient_part_case(uuid,uuid,uuid,text,text),food_identity.open_ingredient_part_case(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.open_ingredient_part_case(uuid,uuid,uuid,text,text),food_identity.open_ingredient_part_case(uuid,uuid,uuid,text,text) to authenticated;
