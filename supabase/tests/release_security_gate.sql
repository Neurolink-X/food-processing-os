-- Read-only structural release gate. Run against the intended environment after all migrations.
-- This checks database exposure, not business authorization correctness or browser sessions.
do $$
declare failures text;
begin
 select string_agg(c.relname,', ' order by c.relname) into failures from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind in('r','p') and not c.relrowsecurity;
 if failures is not null then raise exception 'Public tables without RLS: %',failures; end if;
 select string_agg(c.relname,', ' order by c.relname) into failures from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind in('r','p') and (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') or has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE'));
 if failures is not null then raise exception 'Unexpected direct public table access: %',failures; end if;
 select string_agg(p.proname,', ' order by p.proname) into failures from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.prosecdef and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'));
 if failures is not null then raise exception 'Callable privileged functions in public schema: %',failures; end if;
 select string_agg(p.proname,', ' order by p.proname) into failures from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and has_function_privilege('anon',p.oid,'EXECUTE') and p.oid not in(
 'public.current_business_mode()'::regprocedure,'public.direct_offer_directory(integer)'::regprocedure,'public.discover_harvest(text,uuid)'::regprocedure,'public.industry_service_directory(text)'::regprocedure,'public.manufacturer_directory()'::regprocedure,'public.master_catalog(text,integer)'::regprocedure,'public.master_catalog_offers(uuid,integer)'::regprocedure,'public.public_ingredients()'::regprocedure,'public.public_offer_details(uuid)'::regprocedure,'public.filter_ingredient_offers(text,integer,uuid,numeric,numeric,numeric,numeric,text,numeric,numeric,text,uuid)'::regprocedure,'public.public_catalog_facets()'::regprocedure,'public.search_ingredients(text,integer,uuid)'::regprocedure);
 if failures is not null then raise exception 'Unreviewed anonymous RPCs: %',failures; end if;
end $$;
select 'structural database release gate passed' as result;
