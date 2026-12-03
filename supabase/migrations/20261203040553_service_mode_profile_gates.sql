-- Enable laboratory and packaging requests only in modes with matching capabilities.
create or replace function food_identity.mode_capabilities(mode_key text)
returns text[] language sql immutable set search_path='' as $$
 select case mode_key
 when 'multipurpose' then array['ingredient_rfq','agriculture','trade','contract','private_label','laboratory','packaging']
 when 'ingredients' then array['ingredient_rfq']
 when 'wholesale' then array['ingredient_rfq']
 when 'agriculture' then array['agriculture']
 when 'trade' then array['trade']
 when 'manufacturing' then array['ingredient_rfq','contract','private_label','laboratory','packaging']
 when 'contract' then array['contract']
 when 'private_label' then array['private_label','packaging']
 when 'packaging' then array['packaging']
 else array[]::text[] end
$$;
create or replace function food_identity.enforce_new_commercial_mode()
returns trigger language plpgsql security definer set search_path='' as $$
declare current_mode text; capability text;
begin
 if TG_TABLE_NAME='ingredient_rfqs' then capability:='ingredient_rfq';
 elsif TG_TABLE_NAME='harvest_enquiries' then capability:=case when NEW.destination_country='IN' then 'agriculture' else 'trade' end;
 elsif TG_TABLE_NAME in ('manufacturing_projects','industry_service_requests') then capability:=NEW.kind;
 else raise exception 'Unknown commercial entry point' using errcode='55000'; end if;
 select mode into current_mode from food_identity.business_mode_state where singleton for share;
 if current_mode is null or not(capability=any(food_identity.mode_capabilities(current_mode))) then raise exception 'New requests are disabled in the active business mode' using errcode='55000'; end if;
 return NEW;
end $$;
create trigger industry_service_request_mode before insert on public.industry_service_requests for each row execute function food_identity.enforce_new_commercial_mode();
-- Bind service review to the provider's actual profile revision.
alter table public.industry_service_offers add column profile_revision integer;
create function food_identity.bind_service_profile_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 select revision into NEW.profile_revision from public.organisation_business_profiles where organisation_id=NEW.organisation_id;
 if NEW.profile_revision is null then raise exception 'Provider profile required' using errcode='55000'; end if;
 return NEW;
end $$;
revoke all on function food_identity.bind_service_profile_revision() from public,anon,authenticated;
create trigger service_profile_revision before insert on public.industry_service_offers for each row execute function food_identity.bind_service_profile_revision();
create or replace function food_identity.service_offer_eligible(target uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.industry_service_offers o join public.organisation_business_profiles p on p.organisation_id=o.organisation_id and p.revision=o.profile_revision
 join public.organisation_business_reviews r on r.organisation_id=p.organisation_id and r.revision=p.revision
 where o.id=target and o.status='approved' and o.valid_until >= (now() at time zone 'Asia/Kolkata')::date and r.status='approved')
$$;
