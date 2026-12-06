create or replace function food_identity.platform_directory(term text,page_number integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare query text:=lower(btrim(coalesce(term,'')));offset_count integer;root_access boolean:=food_identity.is_platform_admin();
begin
 if auth.uid() is null or not (root_access or food_identity.has_platform_capability('directory')) then raise exception 'Directory permission required' using errcode='42501';end if;
 if char_length(query)>120 or page_number is null or page_number not between 1 and 1000 then raise exception 'Invalid directory query' using errcode='22023';end if;
 offset_count:=(page_number-1)*25;
 return jsonb_build_object(
 'organisations',coalesce((select jsonb_agg(to_jsonb(x)) from (select o.id,o.name,p.business_type,p.city from public.organisations o left join public.organisation_business_profiles p on p.organisation_id=o.id where query='' or strpos(lower(o.name||' '||coalesce(p.legal_name,'')),query)>0 order by o.name,o.id limit 26 offset offset_count)x),'[]'::jsonb),
 'accounts',coalesce((select jsonb_agg(to_jsonb(x)) from (
 select u.id,u.email,u.email_confirmed_at is not null as verified,
 (u.banned_until is not null and u.banned_until>now()) as auth_banned,
 exists(select 1 from food_identity.account_restrictions r where r.user_id=u.id and r.restricted) as suspended,
 case when root_access then u.created_at end as registered_at,
 case when root_access then u.last_sign_in_at end as last_sign_in_at,
 case when root_access then left(u.raw_app_meta_data->>'provider',40) end as provider,
 case when root_access then left(coalesce(nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name','')),120) end as display_name,
 case when root_access then case
 when exists(select 1 from food_identity.platform_admins a where a.user_id=u.id) then 'super_admin'
 when exists(select 1 from food_identity.platform_capabilities c where c.user_id=u.id) or exists(select 1 from food_identity.business_reviewers b where b.user_id=u.id) or exists(select 1 from food_identity.export_reviewers e where e.user_id=u.id) then 'platform_staff'
 when exists(select 1 from public.organisation_memberships m left join public.organisation_business_profiles p on p.organisation_id=m.organisation_id where m.user_id=u.id and (p.business_type is not null or m.role in ('manager','member'))) then 'business'
 else 'customer' end end as account_kind
 from auth.users u
 where query='' or strpos(lower(coalesce(u.email,'')),query)>0 or (root_access and strpos(lower(coalesce(u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name','')),query)>0)
 order by case when root_access then u.created_at end desc nulls last,u.email,u.id limit 26 offset offset_count
 )x),'[]'::jsonb));
end $$;
