-- Personal read state and opt-out preferences over existing immutable operational events.
-- No duplicate notification rows, no external delivery and no broader audit access.
create table food_identity.notification_preferences(
 user_id uuid not null references auth.users(id) on delete cascade,
 category text not null check(category in('commerce','manufacturing','quality','finance','team')),
 enabled boolean not null,updated_at timestamptz not null default now(),primary key(user_id,category)
);
create table food_identity.notification_reads(
 user_id uuid not null references auth.users(id) on delete cascade,
 event_id uuid not null references public.organisation_audit_events(id) on delete cascade,
 read_at timestamptz not null default now(),primary key(user_id,event_id)
);
alter table food_identity.notification_preferences enable row level security;
alter table food_identity.notification_reads enable row level security;
revoke all on food_identity.notification_preferences,food_identity.notification_reads from public,anon,authenticated;
create function food_identity.notification_category(event_type text) returns text language sql immutable set search_path='' as $$
 select case
 when event_type like 'ingredient.%' and (event_type like '%recall%' or event_type like '%quality%' or event_type like '%lot_%') then 'quality'
 when event_type like 'laboratory.%' or event_type like 'service.%' then 'quality'
 when event_type like 'manufacturing.%' then 'manufacturing'
 when event_type like '%refund%' or event_type like '%bank_transfer%' or event_type like '%commission%' or event_type like '%subscription%' or event_type like '%invoice%' then 'finance'
 when event_type like 'ingredient.%' or event_type like 'procurement.%' or event_type like 'catalog.%' then 'commerce'
 when event_type like 'organisation.%' or event_type like 'team.%' then 'team'
 else null end
$$;
revoke all on function food_identity.notification_category(text) from public,anon,authenticated;
create function food_identity.notification_inbox(selected_category text,unread_only boolean,page_number integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();rows jsonb;preferences jsonb;
begin
 if food_identity.verified_actor_email() is null then raise exception 'Verified account required' using errcode='42501';end if;
 if selected_category is null or selected_category not in('all','commerce','manufacturing','quality','finance','team') or unread_only is null or page_number is null or page_number not between 1 and 1000 then raise exception 'Invalid notification filter' using errcode='22023';end if;
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into rows from (
 select e.id,o.name as organisation,e.event_type,food_identity.notification_category(e.event_type) as category,e.occurred_at,r.read_at
 from public.organisation_memberships m join public.organisation_audit_events e on e.organisation_id=m.organisation_id
 join public.organisations o on o.id=e.organisation_id
 left join food_identity.notification_reads r on r.event_id=e.id and r.user_id=actor
 left join food_identity.notification_preferences p on p.user_id=actor and p.category=food_identity.notification_category(e.event_type)
 where m.user_id=actor and m.role='owner' and food_identity.notification_category(e.event_type) is not null
 and coalesce(p.enabled,true) and (selected_category='all' or food_identity.notification_category(e.event_type)=selected_category)
 and (not unread_only or r.read_at is null)
 order by e.occurred_at desc,e.id desc limit 26 offset (page_number-1)*25)x;
 select jsonb_object_agg(c,coalesce(p.enabled,true)) into preferences from unnest(array['commerce','manufacturing','quality','finance','team']) c left join food_identity.notification_preferences p on p.user_id=actor and p.category=c;
 return jsonb_build_object('items',rows,'preferences',preferences);
end $$;
create function food_identity.mark_notification_read(target_event uuid)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if food_identity.verified_actor_email() is null or not exists(select 1 from public.organisation_audit_events e join public.organisation_memberships m on m.organisation_id=e.organisation_id where e.id=target_event and m.user_id=actor and m.role='owner' and food_identity.notification_category(e.event_type) is not null) then raise exception 'Notification unavailable' using errcode='42501';end if;
 insert into food_identity.notification_reads(user_id,event_id) values(actor,target_event) on conflict do nothing;
end $$;
create function food_identity.set_notification_preference(target_category text,active boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if food_identity.verified_actor_email() is null then raise exception 'Verified account required' using errcode='42501';end if;
 if target_category is null or target_category not in('commerce','manufacturing','quality','finance','team') or active is null then raise exception 'Invalid preference' using errcode='22023';end if;
 insert into food_identity.notification_preferences(user_id,category,enabled) values(auth.uid(),target_category,active)
 on conflict(user_id,category) do update set enabled=excluded.enabled,updated_at=now();
end $$;
create function public.notification_inbox(selected_category text,unread_only boolean,page_number integer) returns jsonb language sql stable set search_path='' as $$select food_identity.notification_inbox(selected_category,unread_only,page_number)$$;
create function public.mark_notification_read(target_event uuid) returns void language sql set search_path='' as $$select food_identity.mark_notification_read(target_event)$$;
create function public.set_notification_preference(target_category text,active boolean) returns void language sql set search_path='' as $$select food_identity.set_notification_preference(target_category,active)$$;
revoke all on function public.notification_inbox(text,boolean,integer),food_identity.notification_inbox(text,boolean,integer),public.mark_notification_read(uuid),food_identity.mark_notification_read(uuid),public.set_notification_preference(text,boolean),food_identity.set_notification_preference(text,boolean) from public,anon,authenticated;
grant execute on function public.notification_inbox(text,boolean,integer),food_identity.notification_inbox(text,boolean,integer),public.mark_notification_read(uuid),food_identity.mark_notification_read(uuid),public.set_notification_preference(text,boolean),food_identity.set_notification_preference(text,boolean) to authenticated;
