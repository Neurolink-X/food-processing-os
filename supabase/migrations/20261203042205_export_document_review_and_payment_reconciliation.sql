-- Independent review of external document evidence; no automatic regulatory certification.
create table food_identity.export_reviewers(user_id uuid primary key references auth.users(id) on delete cascade);
alter table food_identity.export_reviewers enable row level security;
revoke all on food_identity.export_reviewers from public,anon,authenticated;
create table public.export_document_reviews (
 document_id uuid not null references public.export_document_references(id),
 revision integer not null check(revision>0),
 decision text not null check(decision in('accepted','rejected','withdrawn')),
 evidence_note text not null check(char_length(btrim(evidence_note)) between 10 and 1000),
 reviewer_id uuid not null references auth.users(id), reviewed_at timestamptz not null default now(),
 primary key(document_id,revision)
);
create table public.export_payment_records (
 id uuid primary key, enquiry_id uuid not null references public.export_quote_selections(enquiry_id),
 currency text not null check(currency in('INR','USD','EUR','GBP','AED')),
 amount numeric(25,2) not null check(amount>0),
 bank_reference text not null check(char_length(btrim(bank_reference)) between 5 and 150),
 received_on date not null check(isfinite(received_on)),
 recorded_by uuid not null references auth.users(id), recorded_at timestamptz not null default now(),
 unique(enquiry_id,bank_reference),
 status text not null default 'reported' check(status in('reported','matched','rejected')),
 decided_by uuid references auth.users(id), decided_at timestamptz, decision_note text,
 check((status='reported' and decided_by is null and decided_at is null and decision_note is null) or (status<>'reported' and decided_by is not null and decided_at is not null and decision_note is not null))
);
create index export_payment_enquiry_idx on public.export_payment_records(enquiry_id,recorded_at desc);
alter table public.export_document_reviews enable row level security;
alter table public.export_payment_records enable row level security;
revoke all on public.export_document_reviews,public.export_payment_records from public,anon,authenticated;
grant select on public.export_document_reviews,public.export_payment_records to authenticated;
create function food_identity.is_export_reviewer() returns boolean language sql stable security definer set search_path='' as $$
 select food_identity.verified_actor_email() is not null and exists(select 1 from food_identity.export_reviewers where user_id=auth.uid())
$$;
create policy export_review_participant on public.export_document_reviews for select to authenticated using (
 exists(select 1 from public.export_document_references d where d.id=document_id) or (select food_identity.is_export_reviewer())
);
create policy export_reviewer_document_read on public.export_document_references for select to authenticated using ((select food_identity.is_export_reviewer()));
create policy export_payment_participant on public.export_payment_records for select to authenticated using (exists(select 1 from public.harvest_enquiries e where e.id=enquiry_id));
create function food_identity.review_export_document(target uuid,expected_revision integer,outcome text,evidence text)
returns integer language plpgsql security definer set search_path='' as $$
declare d public.export_document_references%rowtype;e public.harvest_enquiries%rowtype;prev public.export_document_reviews%rowtype;latest integer;
begin
 if not food_identity.is_export_reviewer() then raise exception 'Export reviewer required' using errcode='42501'; end if;
 select * into d from public.export_document_references where id=target for update;
 if not found then raise exception 'Document unavailable' using errcode='55000'; end if;
 select * into e from public.harvest_enquiries where id=d.enquiry_id;
 if exists(select 1 from public.organisation_memberships where user_id=auth.uid() and organisation_id in(e.buyer_id,e.supplier_id)) then raise exception 'Independent reviewer required' using errcode='42501'; end if;
 if expected_revision is null or expected_revision<0 or outcome is null or outcome not in('accepted','rejected','withdrawn') or evidence is null or char_length(btrim(evidence)) not between 10 and 1000 then raise exception 'Review evidence required' using errcode='22023'; end if;
 select * into prev from public.export_document_reviews where document_id=target order by revision desc limit 1;
 latest:=coalesce(prev.revision,0);
 if latest=expected_revision+1 and prev.decision=outcome and prev.evidence_note=btrim(evidence) and prev.reviewer_id=auth.uid() then return latest; end if;
 if latest<>expected_revision or (outcome='withdrawn' and prev.decision is distinct from 'accepted') then raise exception 'Current review revision required' using errcode='55000'; end if;
 insert into public.export_document_reviews(document_id,revision,decision,evidence_note,reviewer_id) values(target,latest+1,outcome,btrim(evidence),auth.uid());
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(e.supplier_id,auth.uid(),'export.document_reviewed');
 return latest+1;
end $$;
create function food_identity.report_export_payment(payment_key uuid,target uuid,paid_amount numeric,reference text,paid_on date)
returns uuid language plpgsql security definer set search_path='' as $$
declare e public.harvest_enquiries%rowtype;q public.export_quote_versions%rowtype; p public.export_payment_records%rowtype; actor uuid; committed numeric;
begin
 select * into e from public.harvest_enquiries where id=target;
 actor:=food_identity.require_team_role(e.buyer_id,array['owner','manager']);
 perform 1 from public.harvest_enquiries where id=target for update;
 perform food_identity.require_team_role(e.buyer_id,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=e.supplier_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501'; end if;
 select v.* into q from public.export_quote_versions v join public.export_quote_selections s on s.enquiry_id=v.enquiry_id and s.revision=v.revision where s.enquiry_id=target;
 if not found then raise exception 'Selected quote required' using errcode='55000'; end if;
 if payment_key is null or paid_amount is null or paid_amount<=0 or paid_amount>q.total or paid_amount<>round(paid_amount,2) or reference is null or char_length(btrim(reference)) not between 5 and 150 or paid_on is null or not isfinite(paid_on) or paid_on>(now() at time zone 'Asia/Kolkata')::date then raise exception 'Invalid external payment report' using errcode='22023'; end if;
 select * into p from public.export_payment_records where id=payment_key;
 if found then
 if p.enquiry_id=target and p.amount=paid_amount and p.bank_reference=btrim(reference) and p.received_on=paid_on then return payment_key;end if;
 raise exception 'Payment key unavailable' using errcode='22023';end if;
 select coalesce(sum(amount),0) into committed from public.export_payment_records where enquiry_id=target and status in('reported','matched');
 if committed+paid_amount>q.total then raise exception 'Amount exceeds selected quote balance' using errcode='22023';end if;
 insert into public.export_payment_records(id,enquiry_id,currency,amount,bank_reference,received_on,recorded_by) values(payment_key,target,q.currency,paid_amount,btrim(reference),paid_on,actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(e.buyer_id,actor,'export.payment_reported');
 return payment_key;
end $$;
create function food_identity.reconcile_export_payment(target uuid,outcome text,evidence text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.export_payment_records%rowtype;e public.harvest_enquiries%rowtype;actor uuid;
begin
 select * into p from public.export_payment_records where id=target;
 select * into e from public.harvest_enquiries where id=p.enquiry_id;
 actor:=food_identity.require_team_role(e.supplier_id,array['owner']);
 perform 1 from public.harvest_enquiries where id=e.id for update;
 select * into p from public.export_payment_records where id=target for update;
 perform food_identity.require_team_role(e.supplier_id,array['owner']);
 if exists(select 1 from public.organisation_memberships where organisation_id=e.buyer_id and user_id=actor) then raise exception 'Independent supplier required' using errcode='42501'; end if;
 if outcome is null or outcome not in('matched','rejected') or evidence is null or char_length(btrim(evidence)) not between 10 and 1000 then raise exception 'Bank reconciliation evidence required' using errcode='22023';end if;
 if p.status=outcome and p.decision_note=btrim(evidence) and p.decided_by=actor then return;end if;
 if p.status<>'reported' then raise exception 'Payment already decided' using errcode='55000';end if;
 update public.export_payment_records set status=outcome,decided_by=actor,decided_at=now(),decision_note=btrim(evidence) where id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(e.supplier_id,actor,'export.payment_reconciled');
end $$;
create function public.can_review_export_documents() returns boolean language sql stable set search_path='' as $$select food_identity.is_export_reviewer()$$;
create function public.review_export_document(target uuid,expected_revision integer,outcome text,evidence text) returns integer language sql set search_path='' as $$select food_identity.review_export_document(target,expected_revision,outcome,evidence)$$;
create function public.report_export_payment(payment_key uuid,target uuid,paid_amount numeric,reference text,paid_on date) returns uuid language sql set search_path='' as $$select food_identity.report_export_payment(payment_key,target,paid_amount,reference,paid_on)$$;
create function public.reconcile_export_payment(target uuid,outcome text,evidence text) returns void language sql set search_path='' as $$select food_identity.reconcile_export_payment(target,outcome,evidence)$$;
revoke all on function public.can_review_export_documents(),food_identity.is_export_reviewer(),public.review_export_document(uuid,integer,text,text),food_identity.review_export_document(uuid,integer,text,text),public.report_export_payment(uuid,uuid,numeric,text,date),food_identity.report_export_payment(uuid,uuid,numeric,text,date),public.reconcile_export_payment(uuid,text,text),food_identity.reconcile_export_payment(uuid,text,text) from public,anon,authenticated;
grant execute on function public.can_review_export_documents(),food_identity.is_export_reviewer(),public.review_export_document(uuid,integer,text,text),food_identity.review_export_document(uuid,integer,text,text),public.report_export_payment(uuid,uuid,numeric,text,date),food_identity.report_export_payment(uuid,uuid,numeric,text,date),public.reconcile_export_payment(uuid,text,text),food_identity.reconcile_export_payment(uuid,text,text) to authenticated;
