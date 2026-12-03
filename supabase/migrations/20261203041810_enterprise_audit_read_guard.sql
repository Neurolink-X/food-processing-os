-- Audit records are only readable by an active verified organisation owner.
drop policy organisation_audit_read_owner on public.organisation_audit_events;
create policy organisation_audit_read_owner on public.organisation_audit_events for select to authenticated using (
 (select food_identity.verified_actor_email()) is not null and exists(
 select 1 from public.organisation_memberships m where m.organisation_id=organisation_audit_events.organisation_id and m.user_id=(select auth.uid()) and m.role='owner')
);
create index organisation_audit_page_idx on public.organisation_audit_events(organisation_id,occurred_at desc,id desc);
