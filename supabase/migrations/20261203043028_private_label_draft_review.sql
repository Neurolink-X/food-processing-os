-- Versioned private-label artwork content drafts. No statutory or production approval.
create table public.private_label_drafts(
 project_id uuid not null references public.manufacturing_projects(id),
 revision integer not null check(revision>0),
 brand text not null check(char_length(btrim(brand)) between 2 and 120),
 product_name text not null check(char_length(btrim(product_name)) between 2 and 150),
 net_weight_g numeric(12,3) not null check(net_weight_g>0),
 pack_material text not null check(char_length(btrim(pack_material)) between 3 and 200),
 ingredients text not null check(char_length(btrim(ingredients)) between 3 and 2000),
 allergen_note text not null check(char_length(btrim(allergen_note)) between 3 and 1000),
 nutrition_note text not null check(char_length(btrim(nutrition_note)) between 3 and 2000),
 label_note text not null check(char_length(btrim(label_note)) between 3 and 2000),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 primary key(project_id,revision)
);
create table public.private_label_draft_reviews(
 project_id uuid not null, revision integer not null,
 decision text not null check(decision in('accepted_for_further_review','changes_requested')),
 note text not null check(char_length(btrim(note)) between 5 and 1000),
 reviewed_by uuid not null references auth.users(id), reviewed_at timestamptz not null default now(),
 primary key(project_id,revision),
 foreign key(project_id,revision) references public.private_label_drafts(project_id,revision)
);
alter table public.private_label_drafts enable row level security;
alter table public.private_label_draft_reviews enable row level security;
revoke all on public.private_label_drafts,public.private_label_draft_reviews from public,anon,authenticated;
grant select on public.private_label_drafts,public.private_label_draft_reviews to authenticated;
create policy label_draft_participant on public.private_label_drafts for select to authenticated using(exists(select 1 from public.manufacturing_projects p where p.id=project_id));
create policy label_review_participant on public.private_label_draft_reviews for select to authenticated using(exists(select 1 from public.manufacturing_projects p where p.id=project_id));
create function food_identity.save_private_label_draft(target uuid,expected_revision integer,brand_name text,label_product text,weight_g numeric,material text,ingredient_text text,allergens text,nutrition text,notes text)
returns integer language plpgsql security definer set search_path='' as $$
declare p public.manufacturing_projects%rowtype;d public.private_label_drafts%rowtype;actor uuid;latest integer;
begin
 select * into p from public.manufacturing_projects where id=target;
 actor:=food_identity.require_team_role(p.buyer_id,array['owner','manager']);
 select * into p from public.manufacturing_projects where id=target for update;
 perform food_identity.require_team_role(p.buyer_id,array['owner','manager']);
 if p.kind<>'private_label' or p.status='closed' or exists(select 1 from public.organisation_memberships where organisation_id=p.manufacturer_id and user_id=actor) then raise exception 'Independent private-label buyer required' using errcode='55000';end if;
 if expected_revision is null or expected_revision<0 or weight_g is null or weight_g<=0 or weight_g>=1000000000 or weight_g<>round(weight_g,3) then raise exception 'Invalid label draft' using errcode='22023';end if;
 select * into d from public.private_label_drafts where project_id=target order by revision desc limit 1;
 latest:=coalesce(d.revision,0);
 if latest=expected_revision+1 and d.brand=btrim(brand_name) and d.product_name=btrim(label_product) and d.net_weight_g=weight_g and d.pack_material=btrim(material) and d.ingredients=btrim(ingredient_text) and d.allergen_note=btrim(allergens) and d.nutrition_note=btrim(nutrition) and d.label_note=btrim(notes) then return latest;end if;
 if latest<>expected_revision then raise exception 'Reload latest draft' using errcode='55000';end if;
 insert into public.private_label_drafts(project_id,revision,brand,product_name,net_weight_g,pack_material,ingredients,allergen_note,nutrition_note,label_note,created_by)
 values(target,latest+1,btrim(brand_name),btrim(label_product),weight_g,btrim(material),btrim(ingredient_text),btrim(allergens),btrim(nutrition),btrim(notes),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.buyer_id,actor,'private_label.draft_saved');
 return latest+1;
end $$;
create function food_identity.review_private_label_draft(target uuid,target_revision integer,outcome text,review_note text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.manufacturing_projects%rowtype;r public.private_label_draft_reviews%rowtype;actor uuid;
begin
 select * into p from public.manufacturing_projects where id=target;
 actor:=food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 select * into p from public.manufacturing_projects where id=target for update;
 perform food_identity.require_team_role(p.manufacturer_id,array['owner','manager']);
 if p.kind<>'private_label' or p.status='closed' or exists(select 1 from public.organisation_memberships where organisation_id=p.buyer_id and user_id=actor) then raise exception 'Independent manufacturer required' using errcode='42501';end if;
 select * into r from public.private_label_draft_reviews where project_id=target and revision=target_revision;
 if found then
 if r.decision=outcome and r.note=btrim(review_note) and r.reviewed_by=actor then return;end if;
 raise exception 'Draft review already recorded' using errcode='55000';end if;
 if target_revision is null or target_revision is distinct from (select max(revision) from public.private_label_drafts where project_id=target) then raise exception 'Current draft required' using errcode='55000';end if;
 insert into public.private_label_draft_reviews(project_id,revision,decision,note,reviewed_by) values(target,target_revision,outcome,btrim(review_note),actor);
 insert into public.organisation_audit_events(organisation_id,actor_id,event_type) values(p.manufacturer_id,actor,'private_label.draft_reviewed');
end $$;
create function public.save_private_label_draft(target uuid,expected_revision integer,brand_name text,label_product text,weight_g numeric,material text,ingredient_text text,allergens text,nutrition text,notes text)
returns integer language sql set search_path='' as $$select food_identity.save_private_label_draft(target,expected_revision,brand_name,label_product,weight_g,material,ingredient_text,allergens,nutrition,notes)$$;
create function public.review_private_label_draft(target uuid,target_revision integer,outcome text,review_note text)
returns void language sql set search_path='' as $$select food_identity.review_private_label_draft(target,target_revision,outcome,review_note)$$;
revoke all on function public.save_private_label_draft(uuid,integer,text,text,numeric,text,text,text,text,text),food_identity.save_private_label_draft(uuid,integer,text,text,numeric,text,text,text,text,text),public.review_private_label_draft(uuid,integer,text,text),food_identity.review_private_label_draft(uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.save_private_label_draft(uuid,integer,text,text,numeric,text,text,text,text,text),food_identity.save_private_label_draft(uuid,integer,text,text,numeric,text,text,text,text,text),public.review_private_label_draft(uuid,integer,text,text),food_identity.review_private_label_draft(uuid,integer,text,text) to authenticated;
