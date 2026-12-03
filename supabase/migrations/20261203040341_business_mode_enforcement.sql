-- Global mode configuration: restrict new commercial entry points; existing commitments stay serviceable.
create table food_identity.platform_admins (
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table food_identity.platform_admins enable row level security;
revoke all on food_identity.platform_admins from public,anon,authenticated;
create table food_identity.business_mode_state (
 singleton boolean primary key default true check(singleton),
 mode text not null check(mode in('ingredients','b2c','agriculture','wholesale','manufacturing','contract','private_label','packaging','trade','machinery','d2c','multipurpose')),
 revision integer not null check(revision>0), updated_at timestamptz not null default now()
);
insert into food_identity.business_mode_state(mode,revision) values('multipurpose',1);
create table food_identity.business_mode_audit (
 revision integer primary key, previous_mode text not null,new_mode text not null,
 actor_id uuid not null references auth.users(id), reason text not null check(char_length(btrim(reason)) between 5 and 500),
 occurred_at timestamptz not null default now()
);
alter table food_identity.business_mode_state enable row level security;
alter table food_identity.business_mode_audit enable row level security;
revoke all on food_identity.business_mode_state,food_identity.business_mode_audit from public,anon,authenticated;
create function food_identity.mode_capabilities(mode_key text)
returns text[] language sql immutable set search_path='' as $$
 select case mode_key
 when 'multipurpose' then array['ingredient_rfq','agriculture','trade','contract','private_label']
 when 'ingredients' then array['ingredient_rfq']
 when 'wholesale' then array['ingredient_rfq']
 when 'agriculture' then array['agriculture']
 when 'trade' then array['trade']
 when 'manufacturing' then array['ingredient_rfq','contract','private_label']
 when 'contract' then array['contract']
 when 'private_label' then array['private_label']
 else array[]::text[] end
$$;
revoke all on function food_identity.mode_capabilities(text) from public,anon,authenticated;
create function food_identity.is_platform_admin()
returns boolean language sql stable security definer set search_path='' as $$
 select food_identity.verified_actor_email() is not null and exists(select 1 from food_identity.platform_admins where user_id=(select auth.uid()))
$$;
create function food_identity.current_business_mode()
returns table(mode text,revision integer,capabilities text[]) language sql stable security definer set search_path='' as $$
 select s.mode,s.revision,food_identity.mode_capabilities(s.mode) from food_identity.business_mode_state s where s.singleton
$$;
create function food_identity.set_business_mode(new_mode text,expected_revision integer,change_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare old_state food_identity.business_mode_state%rowtype;
begin
 if not food_identity.is_platform_admin() then raise exception 'Platform admin required' using errcode='42501'; end if;
 if new_mode is null or new_mode not in('ingredients','b2c','agriculture','wholesale','manufacturing','contract','private_label','packaging','trade','machinery','d2c','multipurpose') or expected_revision is null or expected_revision<1
 or change_reason is null or char_length(btrim(change_reason)) not between 5 and 500 then raise exception 'Invalid mode change' using errcode='22023'; end if;
 -- Unsupported verticals are registered but cannot disable all live entry points until their workflows exist.
 if cardinality(food_identity.mode_capabilities(new_mode))=0 then raise exception 'Mode is not operational yet' using errcode='55000'; end if;
 select * into old_state from food_identity.business_mode_state where singleton for update;
 if not found then raise exception 'Mode configuration unavailable' using errcode='55000'; end if;
 if old_state.revision=expected_revision+1 and old_state.mode=new_mode and exists(select 1 from food_identity.business_mode_audit where revision=old_state.revision and actor_id=auth.uid() and reason=btrim(change_reason)) then return old_state.revision; end if;
 if old_state.revision<>expected_revision then raise exception 'Reload current mode' using errcode='55000'; end if;
 if old_state.mode=new_mode then return old_state.revision; end if;
 update food_identity.business_mode_state set mode=new_mode,revision=revision+1,updated_at=now() where singleton;
 insert into food_identity.business_mode_audit(revision,previous_mode,new_mode,actor_id,reason) values(old_state.revision+1,old_state.mode,new_mode,auth.uid(),btrim(change_reason));
 return old_state.revision+1;
end $$;
create function food_identity.enforce_new_commercial_mode()
returns trigger language plpgsql security definer set search_path='' as $$
declare current_mode text; capability text;
begin
 if TG_TABLE_NAME='ingredient_rfqs' then capability:='ingredient_rfq';
 elsif TG_TABLE_NAME='harvest_enquiries' then capability:=case when NEW.destination_country='IN' then 'agriculture' else 'trade' end;
 elsif TG_TABLE_NAME='manufacturing_projects' then capability:=NEW.kind;
 else raise exception 'Unknown commercial entry point' using errcode='55000'; end if;
 select mode into current_mode from food_identity.business_mode_state where singleton for share;
 if current_mode is null or not(capability=any(food_identity.mode_capabilities(current_mode))) then raise exception 'New requests are disabled in the active business mode' using errcode='55000'; end if;
 return NEW;
end $$;
revoke all on function food_identity.enforce_new_commercial_mode() from public,anon,authenticated;
create trigger ingredient_rfq_mode before insert on public.ingredient_rfqs for each row execute function food_identity.enforce_new_commercial_mode();
create trigger harvest_enquiry_mode before insert on public.harvest_enquiries for each row execute function food_identity.enforce_new_commercial_mode();
create trigger manufacturing_request_mode before insert on public.manufacturing_projects for each row execute function food_identity.enforce_new_commercial_mode();
create function public.current_business_mode() returns table(mode text,revision integer,capabilities text[]) language sql stable set search_path='' as $$select * from food_identity.current_business_mode()$$;
create function public.can_manage_business_mode() returns boolean language sql stable set search_path='' as $$select food_identity.is_platform_admin()$$;
create function public.set_business_mode(new_mode text,expected_revision integer,change_reason text) returns integer language sql set search_path='' as $$select food_identity.set_business_mode(new_mode,expected_revision,change_reason)$$;
revoke all on function public.current_business_mode(),food_identity.current_business_mode(),public.can_manage_business_mode(),food_identity.is_platform_admin(),public.set_business_mode(text,integer,text),food_identity.set_business_mode(text,integer,text) from public,anon,authenticated;
grant execute on function public.current_business_mode(),food_identity.current_business_mode() to anon,authenticated;
grant execute on function public.can_manage_business_mode(),food_identity.is_platform_admin(),public.set_business_mode(text,integer,text),food_identity.set_business_mode(text,integer,text) to authenticated;
