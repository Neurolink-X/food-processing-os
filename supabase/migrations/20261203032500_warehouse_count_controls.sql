-- Physical count observations are append-only and never silently adjust inventory.
create table public.harvest_warehouse_counts (
 id uuid primary key, sequence_no bigint generated always as identity unique,
 pickup_id uuid not null references public.harvest_warehouse_receipts(pickup_id),
 buyer_id uuid not null references public.organisations(id), warehouse_id uuid not null,
 expected_kg numeric(12,3) not null check(expected_kg>0),
 counted_kg numeric(12,3) not null check(counted_kg>=0),
 note text not null check(char_length(note) between 3 and 500),
 counted_by uuid not null references auth.users(id), counted_at timestamptz not null default now(),
 foreign key(buyer_id,warehouse_id) references public.buyer_warehouses(organisation_id,id)
);
create index warehouse_counts_receipt_idx on public.harvest_warehouse_counts(pickup_id,sequence_no desc);
alter table public.harvest_warehouse_counts enable row level security;
revoke all on public.harvest_warehouse_counts from public,anon,authenticated;
grant select on public.harvest_warehouse_counts to authenticated;
create policy warehouse_count_read on public.harvest_warehouse_counts for select to authenticated using (
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=harvest_warehouse_counts.buyer_id and m.user_id=(select auth.uid()))
);
create function food_identity.count_warehouse_receipt(target_pickup uuid,count_key uuid,source_warehouse uuid,actual_kg numeric,observation text)
returns uuid language plpgsql security definer set search_path='' as $$
declare r public.harvest_warehouse_receipts%rowtype; old public.harvest_warehouse_counts%rowtype; lot public.ingredient_stock_lots%rowtype; actor uuid;
begin
 select * into r from public.harvest_warehouse_receipts where pickup_id=target_pickup;
 perform 1 from public.organisations where id=r.buyer_id for update;
 actor:=food_identity.require_team_role(r.buyer_id,array['owner','manager']);
 select * into r from public.harvest_warehouse_receipts where pickup_id=target_pickup for update;
 if count_key is null or actual_kg is null or actual_kg<0 or actual_kg>=1000000000 or actual_kg<>round(actual_kg,3) or observation is null or char_length(btrim(observation)) not between 3 and 500 then
  raise exception 'Valid physical count and observation required' using errcode='22023';
 end if;
 select * into old from public.harvest_warehouse_counts where id=count_key;
 if found then
  if old.pickup_id=r.pickup_id and old.warehouse_id=source_warehouse and old.counted_kg=actual_kg and old.note=btrim(observation) then return old.id; end if;
  raise exception 'Count key already used' using errcode='22023';
 end if;
 if source_warehouse is distinct from coalesce(r.current_warehouse_id,r.warehouse_id) then raise exception 'Location changed; refresh before counting' using errcode='55000'; end if;
 if r.lot_id is not null then
  select * into lot from public.ingredient_stock_lots where id=r.lot_id for update;
  if lot.status is distinct from 'hold' or lot.quantity_kg<>r.quantity_kg or lot.processed_kg<>0 or exists(select 1 from public.ingredient_stock_allocations where lot_id=lot.id) then
   raise exception 'Only whole held, never allocated batches are supported' using errcode='55000';
  end if;
 end if;
 insert into public.harvest_warehouse_counts(id,pickup_id,buyer_id,warehouse_id,expected_kg,counted_kg,note,counted_by) values(count_key,r.pickup_id,r.buyer_id,source_warehouse,r.quantity_kg,actual_kg,btrim(observation),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(r.buyer_id,actor,case when actual_kg=r.quantity_kg then 'warehouse.count_matched' else 'warehouse.count_discrepancy' end);
 return count_key;
end $$;
create function food_identity.guard_receipt_count() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.lot_id is distinct from old.lot_id or new.current_warehouse_id is distinct from old.current_warehouse_id)
 and coalesce((select c.counted_kg<>c.expected_kg from public.harvest_warehouse_counts c where c.pickup_id=old.pickup_id order by c.sequence_no desc limit 1),false) then
  raise exception 'Unresolved physical count discrepancy; verify the actual batch' using errcode='55000';
 end if;
 return new;
end $$;
create trigger guard_receipt_count before update of lot_id,current_warehouse_id on public.harvest_warehouse_receipts for each row execute function food_identity.guard_receipt_count();
create function food_identity.guard_count_release() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='available' and old.status is distinct from new.status and exists(
 select 1 from public.harvest_warehouse_receipts r where r.lot_id=new.id and coalesce((select c.counted_kg<>c.expected_kg from public.harvest_warehouse_counts c where c.pickup_id=r.pickup_id order by c.sequence_no desc limit 1),false)
 ) then raise exception 'Unresolved warehouse count discrepancy; quality release blocked' using errcode='55000'; end if;
 return new;
end $$;
create trigger guard_count_release before update of status on public.ingredient_stock_lots for each row execute function food_identity.guard_count_release();
create function public.count_warehouse_receipt(target_pickup uuid,count_key uuid,source_warehouse uuid,actual_kg numeric,observation text) returns uuid language sql set search_path='' as $$select food_identity.count_warehouse_receipt(target_pickup,count_key,source_warehouse,actual_kg,observation)$$;
revoke all on function food_identity.guard_receipt_count(),food_identity.guard_count_release(),public.count_warehouse_receipt(uuid,uuid,uuid,numeric,text),food_identity.count_warehouse_receipt(uuid,uuid,uuid,numeric,text) from public,anon,authenticated;
grant execute on function public.count_warehouse_receipt(uuid,uuid,uuid,numeric,text),food_identity.count_warehouse_receipt(uuid,uuid,uuid,numeric,text) to authenticated;
