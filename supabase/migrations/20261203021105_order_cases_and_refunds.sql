create table public.ingredient_order_cases (
  id uuid primary key,
  order_id uuid not null references public.ingredient_purchase_orders(id),
  supplier_id uuid not null references public.organisations(id),
  category text not null check (category in ('delay','damage','short_delivery','recall','other')),
  description text not null check (char_length(description) between 5 and 1000),
  status text not null default 'open' check (status in ('open','resolved','declined','refund_approved','refund_sent','refund_confirmed','refund_disputed')),
  opened_by uuid not null references auth.users(id),
  opened_at timestamptz not null default now(),
  decision_note text,
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  refund_amount_inr numeric(24,2) check (refund_amount_inr > 0),
  refund_reference text check (refund_reference ~ '^[A-Z0-9][A-Z0-9/-]{5,79}$'),
  refund_sent_by uuid references auth.users(id),
  refund_sent_at timestamptz,
  receipt_note text,
  receipt_reviewed_by uuid references auth.users(id),
  receipt_reviewed_at timestamptz,
  check ((status <> 'open') = (decision_note is not null and decided_by is not null and decided_at is not null)),
  check ((status in ('refund_approved','refund_sent','refund_confirmed','refund_disputed')) = (refund_amount_inr is not null)),
  check ((status in ('refund_sent','refund_confirmed','refund_disputed')) =
    (refund_reference is not null and refund_sent_by is not null and refund_sent_at is not null)),
  check ((status in ('refund_confirmed','refund_disputed')) =
    (receipt_note is not null and receipt_reviewed_by is not null and receipt_reviewed_at is not null))
);
create index ingredient_order_cases_order_idx on public.ingredient_order_cases(order_id,opened_at desc);
create unique index ingredient_refund_reference_once_idx on public.ingredient_order_cases(supplier_id,refund_reference) where refund_reference is not null;
create index ingredient_case_opened_by_idx on public.ingredient_order_cases(opened_by);
create index ingredient_case_decided_by_idx on public.ingredient_order_cases(decided_by);
create index ingredient_case_sent_by_idx on public.ingredient_order_cases(refund_sent_by);
create index ingredient_case_receipt_actor_idx on public.ingredient_order_cases(receipt_reviewed_by);

alter table public.ingredient_order_cases enable row level security;
revoke all on public.ingredient_order_cases from public,anon,authenticated;
grant select on public.ingredient_order_cases to authenticated;
create policy ingredient_order_cases_participants on public.ingredient_order_cases for select to authenticated using (
  exists (select 1 from public.ingredient_purchase_orders as purchase where purchase.id = ingredient_order_cases.order_id)
);

create function food_identity.open_ingredient_order_case(target_order uuid, case_key uuid, kind text, details text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare purchase public.ingredient_purchase_orders%rowtype; actor uuid;
begin
  select * into purchase from public.ingredient_purchase_orders where id = target_order;
  actor := food_identity.require_team_role(purchase.buyer_id,array['owner']);
  perform 1 from public.organisations where id = purchase.supplier_id for update;
  if case_key is null or kind is null or kind not in ('delay','damage','short_delivery','recall','other')
    or details is null or char_length(btrim(details)) not between 5 and 1000 then
    raise exception 'Valid case details required' using errcode='22023';
  end if;
  if kind = 'recall' and not exists (select 1 from public.ingredient_order_recall_notices where order_id = target_order) then
    raise exception 'No batch recall notice exists for this order' using errcode='55000';
  end if;
  if kind in ('damage','short_delivery') and not exists (select 1 from public.ingredient_shipments where order_id = target_order) then
    raise exception 'No dispatch exists for this order' using errcode='55000';
  end if;
  insert into public.ingredient_order_cases(id,order_id,supplier_id,category,description,opened_by)
    values (case_key,target_order,purchase.supplier_id,kind,btrim(details),actor) on conflict (id) do nothing;
  if found then
    insert into public.organisation_audit_events(organisation_id,actor_id,event_type)
      values (purchase.buyer_id,actor,'ingredient.order_case_opened');
  elsif not exists (select 1 from public.ingredient_order_cases where id=case_key and order_id=target_order
    and opened_by=actor and category=kind and description=btrim(details)) then
    raise exception 'Case key already used' using errcode='22023';
  end if;
  return case_key;
end;
$$;

create function food_identity.advance_ingredient_order_case(target_case uuid, transition text, amount numeric, reference text, note text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  issue public.ingredient_order_cases%rowtype;
  purchase public.ingredient_purchase_orders%rowtype;
  actor uuid;
  org uuid;
  counterparty uuid;
  committed numeric;
  credit numeric;
  transfer_ref text := upper(btrim(reference));
  reason text := btrim(note);
  event text;
begin
  select * into issue from public.ingredient_order_cases where id = target_case;
  select * into purchase from public.ingredient_purchase_orders where id = issue.order_id;
  if transition in ('refund_confirmed','refund_disputed') then
    org := purchase.buyer_id;
    counterparty := purchase.supplier_id;
  else
    org := purchase.supplier_id;
    counterparty := purchase.buyer_id;
  end if;
  perform 1 from public.organisations where id = purchase.supplier_id for update;
  actor := food_identity.require_team_role(org,array['owner']);
  if exists (select 1 from public.organisation_memberships where organisation_id = counterparty and user_id = actor) then
    raise exception 'The order case requires independent parties' using errcode='42501';
  end if;
  select * into issue from public.ingredient_order_cases where id = target_case;

  if transition in ('resolved','declined','refund_approved') and issue.status = 'open' then
    if reason is null or char_length(reason) not between 3 and 500 then
      raise exception 'Decision note required' using errcode='22023';
    end if;
    if transition = 'refund_approved' then
      if amount is null or amount <= 0 or amount >= 10000000000000000000000 or amount <> round(amount,2) then
        raise exception 'Enter a valid refund amount' using errcode='22023';
      end if;
      select reported_total_inr into credit from public.ingredient_bank_transfer_reports
        where order_id = issue.order_id and status = 'confirmed';
      select coalesce(sum(refund_amount_inr),0) into committed from public.ingredient_order_cases where order_id = issue.order_id;
      if credit is null or amount + committed > credit then
        raise exception 'Refund exceeds remaining reconciled bank credit' using errcode='55000';
      end if;
    end if;
    update public.ingredient_order_cases set status=transition,decision_note=reason,decided_by=actor,decided_at=now(),
      refund_amount_inr=case when transition='refund_approved' then amount else null end where id=target_case;
    event := 'ingredient.case_' || transition;
  elsif transition = 'refund_sent' and issue.status = 'refund_approved' then
    if transfer_ref is null or transfer_ref !~ '^[A-Z0-9][A-Z0-9/-]{5,79}$'
      or amount is distinct from issue.refund_amount_inr then
      raise exception 'Match the sent amount and supply its bank reference' using errcode='22023';
    end if;
    update public.ingredient_order_cases set status=transition,refund_reference=transfer_ref,
      refund_sent_by=actor,refund_sent_at=now() where id=target_case;
    event := 'ingredient.case_refund_sent';
  elsif transition in ('refund_confirmed','refund_disputed') and issue.status = 'refund_sent' then
    if reason is null or char_length(reason) not between 3 and 500
      or (transition='refund_confirmed' and amount is distinct from issue.refund_amount_inr) then
      raise exception 'Enter a receipt note and confirm only the exact amount' using errcode='22023';
    end if;
    update public.ingredient_order_cases set status=transition,receipt_note=reason,
      receipt_reviewed_by=actor,receipt_reviewed_at=now() where id=target_case;
    event := 'ingredient.case_' || transition;
  elsif (transition in ('resolved','declined','refund_approved') and issue.status = transition
      and issue.decided_by=actor and issue.decision_note=reason
      and (transition <> 'refund_approved' or issue.refund_amount_inr=amount))
    or (transition='refund_sent' and issue.refund_sent_by=actor and issue.refund_reference=transfer_ref
      and issue.refund_amount_inr=amount)
    or (transition in ('refund_confirmed','refund_disputed') and issue.status=transition
      and issue.receipt_reviewed_by=actor and issue.receipt_note=reason
      and (transition <> 'refund_confirmed' or issue.refund_amount_inr=amount)) then
    return;
  else
    raise exception 'Case state changed or transition unavailable' using errcode='55000';
  end if;
  insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values (org,actor,event);
end;
$$;

create function public.open_ingredient_order_case(target_order uuid, case_key uuid, kind text, details text)
returns uuid language sql set search_path = '' as $$ select food_identity.open_ingredient_order_case(target_order,case_key,kind,details) $$;
create function public.advance_ingredient_order_case(target_case uuid, transition text, amount numeric, reference text, note text)
returns void language sql set search_path = '' as $$ select food_identity.advance_ingredient_order_case(target_case,transition,amount,reference,note) $$;
revoke all on function public.open_ingredient_order_case(uuid,uuid,text,text),food_identity.open_ingredient_order_case(uuid,uuid,text,text),
  public.advance_ingredient_order_case(uuid,text,numeric,text,text),food_identity.advance_ingredient_order_case(uuid,text,numeric,text,text)
  from public,anon,authenticated;
grant execute on function public.open_ingredient_order_case(uuid,uuid,text,text),food_identity.open_ingredient_order_case(uuid,uuid,text,text),
  public.advance_ingredient_order_case(uuid,text,numeric,text,text),food_identity.advance_ingredient_order_case(uuid,text,numeric,text,text)
  to authenticated;
