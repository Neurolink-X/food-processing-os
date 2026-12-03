begin;
insert into auth.users(id,aud,role,email,email_confirmed_at) values
 ('a4010000-0000-4000-8000-000000000001','authenticated','authenticated','notice-a@example.invalid',now()),
 ('a4010000-0000-4000-8000-000000000002','authenticated','authenticated','notice-b@example.invalid',now());
set local role authenticated;
select set_config('request.jwt.claim.sub','a4010000-0000-4000-8000-000000000001',true);
select set_config('notice.org',public.create_organisation('Synthetic notification organisation')::text,true);
select set_config('notice.event',(select id::text from public.organisation_audit_events where organisation_id=current_setting('notice.org')::uuid and event_type='organisation.created'),true);
do $$begin
 if jsonb_array_length(public.notification_inbox('team',true,1)->'items')<>1 then raise exception 'Missing operational event';end if;
end$$;
select public.mark_notification_read(current_setting('notice.event')::uuid);
select public.mark_notification_read(current_setting('notice.event')::uuid);
do $$begin
 if jsonb_array_length(public.notification_inbox('team',true,1)->'items')<>0 or jsonb_array_length(public.notification_inbox('team',false,1)->'items')<>1 then raise exception 'Read state wrong';end if;
end$$;
select public.set_notification_preference('team',false);
do $$begin
 if jsonb_array_length(public.notification_inbox('all',false,1)->'items')<>0 then raise exception 'Preference ignored';end if;
end$$;
select set_config('request.jwt.claim.sub','a4010000-0000-4000-8000-000000000002',true);
do $$begin
 if jsonb_array_length(public.notification_inbox('all',false,1)->'items')<>0 then raise exception 'Cross-tenant leak';end if;
 begin perform public.mark_notification_read(current_setting('notice.event')::uuid);raise exception 'Outsider marked event';exception when insufficient_privilege then null;end;
 if (public.notification_inbox('all',false,1)->'preferences'->>'team')::boolean is not true then raise exception 'Preference leaked';end if;
end$$;
reset role;
rollback;
