-- Application-level access restriction; no mutation of Supabase Auth credentials or external bans.
create table food_identity.account_restrictions(
 user_id uuid primary key references auth.users(id),
 restricted boolean not null,reason text not null check(char_length(reason) between 5 and 500),
 changed_by uuid not null references auth.users(id),changed_at timestamptz not null default now()
);
create table food_identity.account_control_audit(
 id bigint generated always as identity primary key,user_id uuid not null references auth.users(id),
 restricted boolean not null,reason text not null,changed_by uuid not null references auth.users(id),changed_at timestamptz not null default now()
);
alter table food_identity.account_restrictions enable row level security;
alter table food_identity.account_control_audit enable row level security;
revoke all on food_identity.account_restrictions,food_identity.account_control_audit from public,anon,authenticated;
create or replace function food_identity.verified_actor_email() returns text language sql stable security definer set search_path='' as $$
 select lower(btrim(u.email)) from auth.users u where u.id=(select auth.uid()) and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) and not exists(select 1 from food_identity.account_restrictions r where r.user_id=u.id and r.restricted)
$$;
-- All existing authenticated table reads, including older membership policies, require active identity.
do $$
declare t record;
begin
 for t in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p') and c.relrowsecurity
 loop execute format('create policy active_account_required on public.%I as restrictive for select to authenticated using ((select food_identity.verified_actor_email()) is not null)',t.relname);end loop;
end $$;
create or replace function food_identity.create_organisation(organisation_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();new_id uuid;
begin
 if food_identity.verified_actor_email() is null then raise exception 'Active verified account required' using errcode='42501';end if;
 if organisation_name is null or char_length(btrim(organisation_name)) not between 2 and 120 then raise exception 'Invalid organisation name' using errcode='22023';end if;
 insert into public.organisations(name,created_by) values(btrim(organisation_name),actor) returning id into new_id;
 insert into public.organisation_memberships(organisation_id,user_id,role) values(new_id,actor,'owner');
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(new_id,actor,'organisation.created');
 return new_id;
end $$;
create function food_identity.set_account_restriction(target uuid,restricted_state boolean,reason_text text) returns void language plpgsql security definer set search_path='' as $$
declare prior food_identity.account_restrictions%rowtype;
begin
 if not food_identity.is_platform_admin() then raise exception 'Root administrator required' using errcode='42501';end if;
 if target is null or target=auth.uid() or restricted_state is null or reason_text is null or char_length(btrim(reason_text)) not between 5 and 500 then raise exception 'Invalid restriction request' using errcode='22023';end if;
 perform 1 from auth.users where id=target for update;
 if not found or exists(select 1 from food_identity.platform_admins where user_id=target) then raise exception 'Non-root account required' using errcode='42501';end if;
 select * into prior from food_identity.account_restrictions where user_id=target;
 if coalesce(prior.restricted,false)=restricted_state then return;end if;
 insert into food_identity.account_restrictions(user_id,restricted,reason,changed_by) values(target,restricted_state,btrim(reason_text),auth.uid()) on conflict(user_id) do update set restricted=excluded.restricted,reason=excluded.reason,changed_by=excluded.changed_by,changed_at=now();
 insert into food_identity.account_control_audit(user_id,restricted,reason,changed_by) values(target,restricted_state,btrim(reason_text),auth.uid());
end $$;
create function food_identity.rename_organisation_display(target uuid,expected_name text,new_name text,reason_text text) returns void language plpgsql security definer set search_path='' as $$
declare current_name text;
begin
 if not food_identity.is_platform_admin() then raise exception 'Root administrator required' using errcode='42501';end if;
 if new_name is null or char_length(btrim(new_name)) not between 2 and 120 or reason_text is null or char_length(btrim(reason_text)) not between 5 and 500 then raise exception 'Invalid organisation update' using errcode='22023';end if;
 select name into current_name from public.organisations where id=target for update;
 if not found or current_name is distinct from expected_name then raise exception 'Reload organisation' using errcode='55000';end if;
 if exists(select 1 from public.organisation_memberships where organisation_id=target and user_id=auth.uid()) then raise exception 'Independent administrator required' using errcode='42501';end if;
 if current_name=btrim(new_name) then return;end if;
 update public.organisations set name=btrim(new_name) where id=target;
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(target,auth.uid(),'organisation.admin_display_renamed');
 insert into food_identity.organisation_display_changes(organisation_id,old_name,new_name,reason,actor_id) values(target,current_name,btrim(new_name),btrim(reason_text),auth.uid());
end $$;
create table food_identity.organisation_display_changes(
 id bigint generated always as identity primary key,organisation_id uuid not null references public.organisations(id),
 old_name text not null,new_name text not null,reason text not null,actor_id uuid not null references auth.users(id),changed_at timestamptz not null default now()
);
alter table food_identity.organisation_display_changes enable row level security;
revoke all on food_identity.organisation_display_changes from public,anon,authenticated;
create function food_identity.account_control_records() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not food_identity.is_platform_admin() then raise exception 'Root administrator required' using errcode='42501';end if;
 return jsonb_build_object('restrictions',coalesce((select jsonb_agg(to_jsonb(x)) from(select user_id,restricted,reason,changed_at from food_identity.account_control_audit order by id desc limit 50)x),'[]'::jsonb),'renames',coalesce((select jsonb_agg(to_jsonb(x)) from(select organisation_id,old_name,new_name,reason,changed_at from food_identity.organisation_display_changes order by id desc limit 50)x),'[]'::jsonb));
end $$;
create function public.set_account_restriction(target uuid,restricted_state boolean,reason_text text) returns void language sql set search_path='' as $$select food_identity.set_account_restriction(target,restricted_state,reason_text)$$;
create function public.rename_organisation_display(target uuid,expected_name text,new_name text,reason_text text) returns void language sql set search_path='' as $$select food_identity.rename_organisation_display(target,expected_name,new_name,reason_text)$$;
create function public.account_control_records() returns jsonb language sql stable set search_path='' as $$select food_identity.account_control_records()$$;
revoke all on function public.set_account_restriction(uuid,boolean,text),food_identity.set_account_restriction(uuid,boolean,text),public.rename_organisation_display(uuid,text,text,text),food_identity.rename_organisation_display(uuid,text,text,text),public.account_control_records(),food_identity.account_control_records() from public,anon,authenticated;
grant execute on function public.set_account_restriction(uuid,boolean,text),food_identity.set_account_restriction(uuid,boolean,text),public.rename_organisation_display(uuid,text,text,text),food_identity.rename_organisation_display(uuid,text,text,text),public.account_control_records(),food_identity.account_control_records() to authenticated;

create or replace function food_identity.platform_directory(term text,page_number integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare query text:=lower(btrim(coalesce(term,'')));offset_count integer;
begin
 if not (food_identity.is_platform_admin() or food_identity.has_platform_capability('directory')) then raise exception 'Directory permission required' using errcode='42501';end if;
 if char_length(query)>120 or page_number is null or page_number not between 1 and 1000 then raise exception 'Invalid directory query' using errcode='22023';end if;
 offset_count:=(page_number-1)*25;
 return jsonb_build_object('organisations',coalesce((select jsonb_agg(to_jsonb(x)) from (select o.id,o.name,p.business_type,p.city from public.organisations o left join public.organisation_business_profiles p on p.organisation_id=o.id where query='' or strpos(lower(o.name||' '||coalesce(p.legal_name,'')),query)>0 order by o.name,o.id limit 26 offset offset_count)x),'[]'::jsonb),'accounts',coalesce((select jsonb_agg(to_jsonb(x)) from (select u.id,u.email,u.email_confirmed_at is not null as verified,(u.banned_until is not null and u.banned_until>now()) as auth_banned,exists(select 1 from food_identity.account_restrictions r where r.user_id=u.id and r.restricted) as suspended from auth.users u where query='' or strpos(lower(coalesce(u.email,'')),query)>0 order by u.email,u.id limit 26 offset offset_count)x),'[]'::jsonb));
end $$;