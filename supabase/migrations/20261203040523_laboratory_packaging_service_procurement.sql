-- Lab and packaging service procurement with independently reviewed provider scope.
create table public.industry_service_offers (
 id uuid primary key, organisation_id uuid not null references public.organisations(id),
 kind text not null check(kind in ('laboratory','packaging')),
 title text not null check(char_length(btrim(title)) between 2 and 120),
 scope text not null check(char_length(btrim(scope)) between 10 and 1000),
 issuer text not null check(char_length(btrim(issuer)) between 2 and 120),
 evidence_ref text not null check(char_length(btrim(evidence_ref)) between 3 and 150),
 valid_until date not null check(isfinite(valid_until)),
 status text not null default 'pending' check(status in ('pending','approved','rejected','revoked')),
 review_note text, reviewed_by uuid references auth.users(id), reviewed_at timestamptz,
 created_at timestamptz not null default now()
);
create index service_offers_org_idx on public.industry_service_offers(organisation_id,created_at desc);
create index service_offers_public_idx on public.industry_service_offers(kind,valid_until) where status='approved';
create table public.industry_service_requests (
 id uuid primary key, offer_id uuid not null references public.industry_service_offers(id),
 buyer_id uuid not null references public.organisations(id),
 provider_id uuid not null references public.organisations(id),
 kind text not null check(kind in ('laboratory','packaging')),
 subject text not null check(char_length(btrim(subject)) between 2 and 120),
 details text not null check(char_length(btrim(details)) between 5 and 2000),
 quantity integer not null check(quantity between 1 and 100000000),
 due_on date not null check(isfinite(due_on)),
 status text not null default 'requested' check(status in ('requested','quoted','accepted','received','completed','acknowledged','closed')),
 quoted_total numeric(16,2) check(quoted_total>0),
 quote_terms text, quote_valid_until date,
 intake_ref text, result_ref text, result_note text, buyer_note text,
 created_at timestamptz not null default now(),
 check(buyer_id<>provider_id)
);
create index service_requests_buyer_idx on public.industry_service_requests(buyer_id,created_at desc);
create index service_requests_provider_idx on public.industry_service_requests(provider_id,created_at desc);
create index service_requests_offer_idx on public.industry_service_requests(offer_id);
alter table public.industry_service_offers enable row level security;
alter table public.industry_service_requests enable row level security;
revoke all on public.industry_service_offers,public.industry_service_requests from public,anon,authenticated;
grant select on public.industry_service_offers,public.industry_service_requests to authenticated;
create policy service_offer_private_read on public.industry_service_offers for select to authenticated using (
 (select food_identity.is_business_reviewer()) or ((select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=industry_service_offers.organisation_id and m.user_id=(select auth.uid())))
);
create policy service_request_participant_read on public.industry_service_requests for select to authenticated using (
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.user_id=(select auth.uid()) and m.organisation_id in(buyer_id,provider_id))
);
create function food_identity.service_offer_eligible(target uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.industry_service_offers o join public.organisation_business_profiles p on p.organisation_id=o.organisation_id
 join public.organisation_business_reviews r on r.organisation_id=p.organisation_id and r.revision=p.revision
 where o.id=target and o.status='approved' and o.valid_until >= (now() at time zone 'Asia/Kolkata')::date and r.status='approved')
$$;
revoke all on function food_identity.service_offer_eligible(uuid) from public,anon,authenticated;
create function food_identity.submit_industry_offer(offer_key uuid,org uuid,service_kind text,service_title text,service_scope text,evidence_issuer text,evidence_reference text,expiry date)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; old public.industry_service_offers%rowtype;
begin
 perform 1 from public.organisations where id=org for update;
 actor:=food_identity.require_team_role(org,array['owner']);
 if offer_key is null or expiry is null or not isfinite(expiry) or expiry<(now() at time zone 'Asia/Kolkata')::date then raise exception 'Valid evidence required' using errcode='22023'; end if;
 if not exists(select 1 from public.organisation_business_profiles p join public.organisation_business_reviews r on r.organisation_id=p.organisation_id and r.revision=p.revision where p.organisation_id=org and r.status='approved' and p.business_type in ('service_provider','supplier','manufacturer')) then raise exception 'Approved provider profile required' using errcode='55000'; end if;
 select * into old from public.industry_service_offers where id=offer_key;
 if found then
 if old.organisation_id=org and old.kind=service_kind and old.title=btrim(service_title) and old.scope=btrim(service_scope) and old.issuer=btrim(evidence_issuer) and old.evidence_ref=btrim(evidence_reference) and old.valid_until=expiry then return offer_key; end if;
 raise exception 'Offer key already used' using errcode='22023'; end if;
 insert into public.industry_service_offers(id,organisation_id,kind,title,scope,issuer,evidence_ref,valid_until) values(offer_key,org,service_kind,btrim(service_title),btrim(service_scope),btrim(evidence_issuer),btrim(evidence_reference),expiry);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'service.offer_submitted');
 return offer_key;
end $$;
create function food_identity.review_industry_offer(target uuid,decision text,note text) returns void language plpgsql security definer set search_path='' as $$
declare o public.industry_service_offers%rowtype; org uuid; actor uuid:=auth.uid();
begin
 if not food_identity.is_business_reviewer() then raise exception 'Independent reviewer required' using errcode='42501'; end if;
 select organisation_id into org from public.industry_service_offers where id=target;
 perform 1 from public.organisations where id=org for update;
 select * into o from public.industry_service_offers where id=target for update;
 if not found or exists(select 1 from public.organisation_memberships where organisation_id=org and user_id=actor) then raise exception 'Independent reviewer required' using errcode='42501'; end if;
 if note is null or char_length(btrim(note)) not between 3 and 500 or decision is null or not ((o.status='pending' and decision in('approved','rejected')) or (o.status='approved' and decision='revoked')) then raise exception 'Invalid decision' using errcode='22023'; end if;
 if decision='approved' and (o.valid_until<(now() at time zone 'Asia/Kolkata')::date or not exists(select 1 from public.organisation_business_profiles p join public.organisation_business_reviews r on r.organisation_id=p.organisation_id and r.revision=p.revision where p.organisation_id=org and r.status='approved')) then raise exception 'Current profile and evidence required' using errcode='55000'; end if;
 update public.industry_service_offers set status=decision,review_note=btrim(note),reviewed_by=actor,reviewed_at=now() where id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'service.offer_'||decision);
end $$;
create function food_identity.industry_service_directory(service_kind text) returns table(id uuid,organisation_id uuid,title text,scope text,provider_name text,city text,valid_until date) language sql stable security definer set search_path='' as $$
 select o.id,o.organisation_id,o.title,o.scope,p.legal_name,p.city,o.valid_until from public.industry_service_offers o join public.organisation_business_profiles p on p.organisation_id=o.organisation_id where o.kind=service_kind and food_identity.service_offer_eligible(o.id) order by o.title,o.id limit 100
$$;
create function food_identity.request_industry_service(request_key uuid,buyer uuid,offer uuid,subject_name text,requirements text,units integer,due date) returns uuid language plpgsql security definer set search_path='' as $$
declare o public.industry_service_offers%rowtype; old public.industry_service_requests%rowtype; actor uuid;
begin
 actor:=food_identity.require_team_role(buyer,array['owner','manager']);
 select * into o from public.industry_service_offers where id=offer;
 if not found or buyer=o.organisation_id then raise exception 'Service unavailable' using errcode='55000'; end if;
 perform 1 from public.organisations where id in(buyer,o.organisation_id) order by id for update;
 perform food_identity.require_team_role(buyer,array['owner','manager']);
 if exists(select 1 from public.organisation_memberships where organisation_id=o.organisation_id and user_id=actor) then raise exception 'Independent buyer required' using errcode='42501'; end if;
 select * into old from public.industry_service_requests where id=request_key;
 if found then
 if old.buyer_id=buyer and old.offer_id=offer and old.subject=btrim(subject_name) and old.details=btrim(requirements) and old.quantity=units and old.due_on=due then return request_key; end if;
 raise exception 'Request key already used' using errcode='22023'; end if;
 if due is null or not isfinite(due) or due<(now() at time zone 'Asia/Kolkata')::date or not food_identity.service_offer_eligible(offer) then raise exception 'Current eligible service required' using errcode='55000'; end if;
 insert into public.industry_service_requests(id,offer_id,buyer_id,provider_id,kind,subject,details,quantity,due_on) values(request_key,offer,buyer,o.organisation_id,o.kind,btrim(subject_name),btrim(requirements),units,due);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(buyer,actor,'service.requested');
 return request_key;
end $$;
create function food_identity.advance_industry_service(target uuid,operation text,amount numeric,validity date,reference text,note text) returns void language plpgsql security definer set search_path='' as $$
declare p public.industry_service_requests%rowtype; actor uuid; org uuid; provider_action boolean; today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 if operation is null or operation not in('quote','accept','receive','complete','acknowledge','close') then raise exception 'Invalid action' using errcode='22023'; end if;
 select * into p from public.industry_service_requests where id=target;
 provider_action:=operation in('quote','receive','complete');
 org:=case when provider_action then p.provider_id else p.buyer_id end;
 actor:=food_identity.require_team_role(org,case when operation='accept' then array['owner'] else array['owner','manager'] end);
 perform 1 from public.organisations where id in(p.buyer_id,p.provider_id) order by id for update;
 perform food_identity.require_team_role(org,case when operation='accept' then array['owner'] else array['owner','manager'] end);
 select * into p from public.industry_service_requests where id=target for update;
 if exists(select 1 from public.organisation_memberships where organisation_id=case when provider_action then p.buyer_id else p.provider_id end and user_id=actor) then raise exception 'Independent parties required' using errcode='42501'; end if;
 if operation='quote' and p.status='quoted' and p.quoted_total=amount and p.quote_valid_until=validity and p.quote_terms=btrim(note) then return; end if;
 if operation='accept' and p.status='accepted' then return; end if;
 if operation='receive' and p.status='received' and p.intake_ref=btrim(reference) then return; end if;
 if operation='complete' and p.status='completed' and p.result_ref=btrim(reference) and p.result_note=btrim(note) then return; end if;
 if operation='acknowledge' and p.status='acknowledged' and p.buyer_note=btrim(note) then return; end if;
 if operation='close' and p.status='closed' then return; end if;
 if operation in('quote','accept','receive','complete') and not food_identity.service_offer_eligible(p.offer_id) then raise exception 'Provider evidence no longer eligible' using errcode='55000'; end if;
 case operation
 when 'quote' then
 if p.status<>'requested' or amount is null or amount<=0 or amount>=100000000000000 or amount<>round(amount,2) or validity is null or not isfinite(validity) or validity<today or note is null or char_length(btrim(note)) not between 5 and 2000 then raise exception 'Invalid quotation' using errcode='22023'; end if;
 update public.industry_service_requests set status='quoted',quoted_total=amount,quote_valid_until=validity,quote_terms=btrim(note) where id=target;
 when 'accept' then
 if p.status<>'quoted' or p.quote_valid_until<today or p.due_on<today then raise exception 'Current quotation required' using errcode='55000'; end if;
 update public.industry_service_requests set status='accepted' where id=target;
 when 'receive' then
 if p.status<>'accepted' or reference is null or char_length(btrim(reference)) not between 3 and 150 then raise exception 'Intake evidence required' using errcode='22023'; end if;
 update public.industry_service_requests set status='received',intake_ref=btrim(reference) where id=target;
 when 'complete' then
 if p.status<>'received' or reference is null or char_length(btrim(reference)) not between 3 and 150 or note is null or char_length(btrim(note)) not between 3 and 2000 then raise exception 'Completion evidence required' using errcode='22023'; end if;
 update public.industry_service_requests set status='completed',result_ref=btrim(reference),result_note=btrim(note) where id=target;
 when 'acknowledge' then
 if p.status<>'completed' or note is null or char_length(btrim(note)) not between 3 and 500 then raise exception 'Completion reference acknowledgement required' using errcode='22023'; end if;
 update public.industry_service_requests set status='acknowledged',buyer_note=btrim(note) where id=target;
 when 'close' then
 if p.status not in('requested','quoted') then raise exception 'Accepted requests cannot be silently closed' using errcode='55000'; end if;
 update public.industry_service_requests set status='closed' where id=target;
 end case;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'service.'||operation);
end $$;
create function public.submit_industry_offer(offer_key uuid,org uuid,service_kind text,service_title text,service_scope text,evidence_issuer text,evidence_reference text,expiry date) returns uuid language sql set search_path='' as $$select food_identity.submit_industry_offer(offer_key,org,service_kind,service_title,service_scope,evidence_issuer,evidence_reference,expiry)$$;
revoke all on function public.submit_industry_offer(uuid,uuid,text,text,text,text,text,date),food_identity.submit_industry_offer(uuid,uuid,text,text,text,text,text,date) from public,anon,authenticated;
grant execute on function public.submit_industry_offer(uuid,uuid,text,text,text,text,text,date),food_identity.submit_industry_offer(uuid,uuid,text,text,text,text,text,date) to authenticated;
create function public.review_industry_offer(target uuid,decision text,note text) returns void language sql set search_path='' as $$select food_identity.review_industry_offer(target,decision,note)$$;
revoke all on function public.review_industry_offer(uuid,text,text),food_identity.review_industry_offer(uuid,text,text) from public,anon,authenticated;
grant execute on function public.review_industry_offer(uuid,text,text),food_identity.review_industry_offer(uuid,text,text) to authenticated;
create function public.industry_service_directory(service_kind text) returns table(id uuid,organisation_id uuid,title text,scope text,provider_name text,city text,valid_until date) language sql set search_path='' as $$select * from food_identity.industry_service_directory(service_kind)$$;
revoke all on function public.industry_service_directory(text),food_identity.industry_service_directory(text) from public,anon,authenticated;
grant execute on function public.industry_service_directory(text),food_identity.industry_service_directory(text) to anon,authenticated;
create function public.request_industry_service(request_key uuid,buyer uuid,offer uuid,subject_name text,requirements text,units integer,due date) returns uuid language sql set search_path='' as $$select food_identity.request_industry_service(request_key,buyer,offer,subject_name,requirements,units,due)$$;
revoke all on function public.request_industry_service(uuid,uuid,uuid,text,text,integer,date),food_identity.request_industry_service(uuid,uuid,uuid,text,text,integer,date) from public,anon,authenticated;
grant execute on function public.request_industry_service(uuid,uuid,uuid,text,text,integer,date),food_identity.request_industry_service(uuid,uuid,uuid,text,text,integer,date) to authenticated;
create function public.advance_industry_service(target uuid,operation text,amount numeric,validity date,reference text,note text) returns void language sql set search_path='' as $$select food_identity.advance_industry_service(target,operation,amount,validity,reference,note)$$;
revoke all on function public.advance_industry_service(uuid,text,numeric,date,text,text),food_identity.advance_industry_service(uuid,text,numeric,date,text,text) from public,anon,authenticated;
grant execute on function public.advance_industry_service(uuid,text,numeric,date,text,text),food_identity.advance_industry_service(uuid,text,numeric,date,text,text) to authenticated;
