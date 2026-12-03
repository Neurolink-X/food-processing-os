-- Atomic buyer checkout of independently negotiated RFQs; supplier stock reservation remains separate.
create table public.ingredient_checkouts(
 id uuid primary key,buyer_id uuid not null references public.organisations(id),
 selections jsonb not null check(jsonb_typeof(selections)='object'),
 total_inr numeric(26,2) not null check(total_inr>=0),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now()
);
create table public.ingredient_checkout_orders(
 checkout_id uuid not null references public.ingredient_checkouts(id),
 order_id uuid not null unique references public.ingredient_purchase_orders(id),
 primary key(checkout_id,order_id)
);
create index ingredient_checkout_buyer_idx on public.ingredient_checkouts(buyer_id,created_at desc);
alter table public.ingredient_checkouts enable row level security;
alter table public.ingredient_checkout_orders enable row level security;
revoke all on public.ingredient_checkouts,public.ingredient_checkout_orders from public,anon,authenticated;
grant select on public.ingredient_checkouts,public.ingredient_checkout_orders to authenticated;
create policy checkout_buyer_read on public.ingredient_checkouts for select to authenticated using(
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=buyer_id and m.user_id=(select auth.uid()))
);
create policy checkout_order_buyer_read on public.ingredient_checkout_orders for select to authenticated using(exists(select 1 from public.ingredient_checkouts c where c.id=checkout_id));
create function food_identity.checkout_ingredient_quotes(checkout_key uuid,buyer uuid,chosen jsonb,expected_total numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; existing public.ingredient_checkouts%rowtype; entry record; r public.ingredient_rfqs%rowtype; q public.ingredient_quote_revisions%rowtype; order_key uuid; total numeric:=0; ids uuid[]:='{}'; groups uuid[]:='{}'; group_key uuid; canonical jsonb:='{}'; rev integer;
begin
 actor:=food_identity.require_team_role(buyer,array['owner']);
 if checkout_key is null or jsonb_typeof(chosen) is distinct from 'object' or expected_total is null or expected_total<=0 or expected_total<>round(expected_total,2) then raise exception 'Invalid checkout' using errcode='22023';end if;
 if (select count(*) from jsonb_each(chosen)) not between 1 and 10 then raise exception 'Select one to ten quotations' using errcode='22023';end if;
 for entry in select key,value from jsonb_each_text(chosen) loop
 if entry.value is null or entry.value !~ '^[1-9][0-9]{0,9}$' then raise exception 'Invalid revision' using errcode='22023';end if;
 rev:=entry.value::integer;
 if entry.key::uuid=any(ids) then raise exception 'Duplicate request' using errcode='22023';end if;
 ids:=array_append(ids,entry.key::uuid);
 canonical:=jsonb_set(canonical,array[(entry.key::uuid)::text],to_jsonb(rev));
 end loop;
 -- Serialize checkout attempts for the same key, not all buyers.
 perform pg_advisory_xact_lock(hashtextextended(checkout_key::text,0));
 select * into existing from public.ingredient_checkouts where id=checkout_key;
 if found then
 if existing.buyer_id=buyer and existing.selections=canonical and existing.total_inr=expected_total then return checkout_key;end if;
 raise exception 'Checkout key unavailable' using errcode='22023';end if;
 if (select count(*) from public.ingredient_rfqs where id=any(ids) and buyer_id=buyer)<>cardinality(ids) then raise exception 'Buyer requests required' using errcode='42501';end if;
 -- Match the existing single-quote order lock order: group, RFQ, supplier.
 perform 1 from public.ingredient_rfq_groups where id in(select group_id from public.ingredient_rfqs where id=any(ids)) order by id for update;
 perform 1 from public.ingredient_rfqs where id=any(ids) or group_id in(select group_id from public.ingredient_rfqs where id=any(ids)) order by id for update;
 perform 1 from public.organisations where id in(select supplier_id from public.ingredient_rfqs where id=any(ids)) order by id for update;
 perform food_identity.require_team_role(buyer,array['owner']);
 for r in select * from public.ingredient_rfqs where id=any(ids) order by id loop
 group_key:=r.group_id;
 if group_key is not null then
 if group_key=any(groups) then raise exception 'Choose only one quote per comparison group' using errcode='22023';end if;
 groups:=array_append(groups,group_key);end if;
 if r.buyer_id<>buyer or r.status<>'open' or r.needed_by<(now() at time zone 'Asia/Kolkata')::date or exists(select 1 from public.organisation_memberships where organisation_id=r.supplier_id and user_id=actor) then raise exception 'Independent open buyer request required' using errcode='55000';end if;
 select * into q from public.ingredient_quote_revisions where rfq_id=r.id order by revision desc limit 1;
 if not found or q.revision<>(canonical->>r.id::text)::integer or q.valid_through<(now() at time zone 'Asia/Kolkata')::date or not food_identity.supplier_is_eligible(r.supplier_id) then raise exception 'Reload current eligible quote' using errcode='55000';end if;
 total:=total+q.landed_total_inr;
 end loop;
 if total<>expected_total then raise exception 'Checkout total changed' using errcode='22023';end if;
 insert into public.ingredient_checkouts(id,buyer_id,selections,total_inr,created_by) values(checkout_key,buyer,canonical,total,actor);
 for r in select * from public.ingredient_rfqs where id=any(ids) order by id loop
 perform food_identity.finish_ingredient_request(r.id,(canonical->>r.id::text)::integer);
 select id into strict order_key from public.ingredient_purchase_orders where rfq_id=r.id;
 insert into public.ingredient_checkout_orders(checkout_id,order_id) values(checkout_key,order_key);
 end loop;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(buyer,actor,'ingredient.checkout_issued');
 return checkout_key;
end $$;
create function public.checkout_ingredient_quotes(checkout_key uuid,buyer uuid,chosen jsonb,expected_total numeric)
returns uuid language sql set search_path='' as $$select food_identity.checkout_ingredient_quotes(checkout_key,buyer,chosen,expected_total)$$;
revoke all on function public.checkout_ingredient_quotes(uuid,uuid,jsonb,numeric),food_identity.checkout_ingredient_quotes(uuid,uuid,jsonb,numeric) from public,anon,authenticated;
grant execute on function public.checkout_ingredient_quotes(uuid,uuid,jsonb,numeric),food_identity.checkout_ingredient_quotes(uuid,uuid,jsonb,numeric) to authenticated;
