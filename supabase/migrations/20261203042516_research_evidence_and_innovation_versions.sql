-- Tenant-private research evidence and versioned experimental product concepts.
create table public.research_evidence (
 id uuid primary key, organisation_id uuid not null references public.organisations(id),
 topic text not null check(char_length(btrim(topic)) between 3 and 150),
 source_title text not null check(char_length(btrim(source_title)) between 3 and 200),
 source_url text not null check(source_url ~ '^https://[^[:space:]]+$' and char_length(source_url)<=1000),
 observed_on date not null check(isfinite(observed_on)),
 geography text not null check(char_length(btrim(geography)) between 2 and 150),
 data_period text not null check(char_length(btrim(data_period)) between 2 and 150),
 finding text not null check(char_length(btrim(finding)) between 10 and 3000),
 methodology text not null check(char_length(btrim(methodology)) between 5 and 1000),
 limitations text not null check(char_length(btrim(limitations)) between 5 and 1000),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
create index research_evidence_org_idx on public.research_evidence(organisation_id,created_at desc,id);
create table public.innovation_projects (
 id uuid primary key, organisation_id uuid not null references public.organisations(id),
 name text not null check(char_length(btrim(name)) between 3 and 150),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
create index innovation_project_org_idx on public.innovation_projects(organisation_id,created_at desc,id);
create table public.innovation_versions (
 project_id uuid not null references public.innovation_projects(id), revision integer not null check(revision>0),
 concept text not null check(char_length(btrim(concept)) between 10 and 3000),
 experiment_plan text not null check(char_length(btrim(experiment_plan)) between 10 and 3000),
 observations text not null check(char_length(btrim(observations)) between 3 and 3000),
 evidence_id uuid references public.research_evidence(id),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
 primary key(project_id,revision)
);
alter table public.research_evidence enable row level security;
alter table public.innovation_projects enable row level security;
alter table public.innovation_versions enable row level security;
revoke all on public.research_evidence,public.innovation_projects,public.innovation_versions from public,anon,authenticated;
grant select on public.research_evidence,public.innovation_projects,public.innovation_versions to authenticated;
create policy research_team_read on public.research_evidence for select to authenticated using (
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=research_evidence.organisation_id and m.user_id=(select auth.uid()) and m.role in('owner','manager'))
);
create policy innovation_team_read on public.innovation_projects for select to authenticated using (
 (select food_identity.verified_actor_email()) is not null and exists(select 1 from public.organisation_memberships m where m.organisation_id=innovation_projects.organisation_id and m.user_id=(select auth.uid()) and m.role in('owner','manager'))
);
create policy innovation_version_read on public.innovation_versions for select to authenticated using (exists(select 1 from public.innovation_projects p where p.id=project_id));
create function food_identity.record_research_evidence(entry_key uuid,org uuid,subject text,title text,url text,observation_date date,region text,period text,summary text,method text,caveats text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; e public.research_evidence%rowtype;
begin
 actor:=food_identity.require_team_role(org,array['owner','manager']);
 perform 1 from public.organisations where id=org for update;
 perform food_identity.require_team_role(org,array['owner','manager']);
 if entry_key is null or observation_date is null or not isfinite(observation_date) or observation_date>(now() at time zone 'Asia/Kolkata')::date then raise exception 'Actual observation date required' using errcode='22023'; end if;
 select * into e from public.research_evidence where id=entry_key;
 if found then
 if e.organisation_id=org and e.topic=btrim(subject) and e.source_title=btrim(title) and e.source_url=btrim(url) and e.observed_on=observation_date and e.geography=btrim(region) and e.data_period=btrim(period) and e.finding=btrim(summary) and e.methodology=btrim(method) and e.limitations=btrim(caveats) then return entry_key; end if;
 raise exception 'Evidence key unavailable' using errcode='22023';end if;
 insert into public.research_evidence(id,organisation_id,topic,source_title,source_url,observed_on,geography,data_period,finding,methodology,limitations,created_by)
 values(entry_key,org,btrim(subject),btrim(title),btrim(url),observation_date,btrim(region),btrim(period),btrim(summary),btrim(method),btrim(caveats),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'research.evidence_recorded');
 return entry_key;
end $$;
create function food_identity.save_innovation_version(project_key uuid,org uuid,project_name text,expected_revision integer,idea text,plan text,results text,evidence uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid; p public.innovation_projects%rowtype; v public.innovation_versions%rowtype; latest integer;
begin
 actor:=food_identity.require_team_role(org,array['owner','manager']);
 perform 1 from public.organisations where id=org for update;
 perform food_identity.require_team_role(org,array['owner','manager']);
 if project_key is null or expected_revision is null or expected_revision<0 or (evidence is not null and not exists(select 1 from public.research_evidence where id=evidence and organisation_id=org)) then raise exception 'Invalid project or evidence' using errcode='22023';end if;
 select * into p from public.innovation_projects where id=project_key;
 if not found then
 if expected_revision<>0 then raise exception 'Project unavailable' using errcode='55000';end if;
 insert into public.innovation_projects(id,organisation_id,name,created_by) values(project_key,org,btrim(project_name),actor);
 elsif p.organisation_id<>org or p.name is distinct from btrim(project_name) then raise exception 'Project key unavailable' using errcode='22023';end if;
 select * into v from public.innovation_versions where project_id=project_key order by revision desc limit 1;
 latest:=coalesce(v.revision,0);
 if latest=expected_revision+1 and v.concept=btrim(idea) and v.experiment_plan=btrim(plan) and v.observations=btrim(results) and v.evidence_id is not distinct from evidence then return latest;end if;
 if latest<>expected_revision then raise exception 'Reload current revision' using errcode='55000';end if;
 insert into public.innovation_versions(project_id,revision,concept,experiment_plan,observations,evidence_id,created_by) values(project_key,latest+1,btrim(idea),btrim(plan),btrim(results),evidence,actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(org,actor,'innovation.version_saved');
 return latest+1;
end $$;
create function public.record_research_evidence(entry_key uuid,org uuid,subject text,title text,url text,observation_date date,region text,period text,summary text,method text,caveats text)
returns uuid language sql set search_path='' as $$select food_identity.record_research_evidence(entry_key,org,subject,title,url,observation_date,region,period,summary,method,caveats)$$;
create function public.save_innovation_version(project_key uuid,org uuid,project_name text,expected_revision integer,idea text,plan text,results text,evidence uuid)
returns integer language sql set search_path='' as $$select food_identity.save_innovation_version(project_key,org,project_name,expected_revision,idea,plan,results,evidence)$$;
revoke all on function public.record_research_evidence(uuid,uuid,text,text,text,date,text,text,text,text,text),food_identity.record_research_evidence(uuid,uuid,text,text,text,date,text,text,text,text,text),public.save_innovation_version(uuid,uuid,text,integer,text,text,text,uuid),food_identity.save_innovation_version(uuid,uuid,text,integer,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.record_research_evidence(uuid,uuid,text,text,text,date,text,text,text,text,text),food_identity.record_research_evidence(uuid,uuid,text,text,text,date,text,text,text,text,text),public.save_innovation_version(uuid,uuid,text,integer,text,text,text,uuid),food_identity.save_innovation_version(uuid,uuid,text,integer,text,text,text,uuid) to authenticated;
