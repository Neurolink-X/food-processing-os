-- Acknowledgement records receipt of a notice, never safety clearance or recall closure.
alter table public.ingredient_order_recall_notices
 add column acknowledged_at timestamptz,
 add column acknowledgement_note text,
 add constraint ingredient_recall_ack_valid check (
  (acknowledged_at is null and acknowledgement_note is null) or
  (acknowledged_at is not null and acknowledgement_note is not null and char_length(btrim(acknowledgement_note)) between 3 and 500)
 );
create function food_identity.acknowledge_ingredient_recall(target_recall uuid,target_order uuid,observation text)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare buyer uuid; actor uuid; notice public.ingredient_order_recall_notices%rowtype; acknowledged timestamptz;
begin
 select buyer_id into buyer from public.ingredient_purchase_orders where id=target_order;
 actor:=food_identity.require_team_role(buyer,array['owner','manager']);
 if observation is null or char_length(btrim(observation)) not between 3 and 500 then
  raise exception 'Acknowledgement note required' using errcode='22023';
 end if;
 select * into notice from public.ingredient_order_recall_notices where recall_id=target_recall and order_id=target_order for update;
 if not found then raise exception 'Notice unavailable' using errcode='42501'; end if;
 if notice.acknowledged_at is not null then
  if notice.acknowledgement_note=btrim(observation) then return notice.acknowledged_at; end if;
  raise exception 'Notice already acknowledged' using errcode='55000';
 end if;
 update public.ingredient_order_recall_notices set acknowledged_at=clock_timestamp(),acknowledgement_note=btrim(observation)
 where recall_id=target_recall and order_id=target_order returning acknowledged_at into acknowledged;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(buyer,actor,'ingredient.recall_acknowledged');
 return acknowledged;
end $$;
create function public.acknowledge_ingredient_recall(target_recall uuid,target_order uuid,observation text)
returns timestamptz language sql set search_path='' as $$select food_identity.acknowledge_ingredient_recall(target_recall,target_order,observation)$$;
revoke all on function public.acknowledge_ingredient_recall(uuid,uuid,text),food_identity.acknowledge_ingredient_recall(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.acknowledge_ingredient_recall(uuid,uuid,text),food_identity.acknowledge_ingredient_recall(uuid,uuid,text) to authenticated;
