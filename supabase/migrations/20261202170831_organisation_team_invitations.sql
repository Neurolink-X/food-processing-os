create table public.organisation_invitations (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  organisation_name text not null,
  invitee_email text not null check (invitee_email = lower(btrim(invitee_email)) and char_length(invitee_email) <= 254),
  invited_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id),
  revoked_at timestamptz,
  check ((accepted_at is null) = (accepted_by is null)),
  check (accepted_at is null or revoked_at is null)
);

create unique index organisation_invitations_pending_idx
  on public.organisation_invitations (organisation_id, invitee_email)
  where accepted_at is null and revoked_at is null;
create index organisation_invitations_inbox_idx on public.organisation_invitations (invitee_email, expires_at)
  where accepted_at is null and revoked_at is null;
create index organisation_invitations_organisation_idx on public.organisation_invitations (organisation_id);
create index organisation_invitations_inviter_idx on public.organisation_invitations (invited_by);
create index organisation_invitations_acceptor_idx on public.organisation_invitations (accepted_by);

alter table public.organisation_invitations enable row level security;
revoke all on public.organisation_invitations from public, anon, authenticated;
grant select on public.organisation_invitations to authenticated;

create function food_identity.verified_actor_email()
returns text language sql stable security definer set search_path = ''
as $$
  select lower(btrim(email)) from auth.users
  where id = (select auth.uid()) and email_confirmed_at is not null
    and (banned_until is null or banned_until <= now())
$$;

revoke all on function food_identity.verified_actor_email() from public, anon, authenticated;
grant execute on function food_identity.verified_actor_email() to authenticated;

create policy invitation_read_participant on public.organisation_invitations
  for select to authenticated using (
    (select food_identity.verified_actor_email()) is not null
    and (
      exists (
        select 1 from public.organisation_memberships as membership
        where membership.organisation_id = organisation_invitations.organisation_id
          and membership.user_id = (select auth.uid()) and membership.role = 'owner'
      )
      or (
        invitee_email = (select food_identity.verified_actor_email())
        and accepted_at is null and revoked_at is null and expires_at > now()
      )
    )
  );

create function food_identity.invite_member(target_organisation uuid, target_email text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_email text := food_identity.verified_actor_email();
  recipient text := lower(btrim(target_email));
  organisation_label text;
  invitation_id uuid;
begin
  if actor_email is null then
    raise exception 'A verified account is required' using errcode = '42501';
  end if;
  if recipient is null or char_length(recipient) > 254
    or recipient !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or recipient = actor_email
  then
    raise exception 'Invalid invitation email' using errcode = '22023';
  end if;

  select organisation.name into organisation_label
  from public.organisations as organisation
  join public.organisation_memberships as membership on membership.organisation_id = organisation.id
  where organisation.id = target_organisation and membership.user_id = actor and membership.role = 'owner';
  if not found then
    raise exception 'Organisation ownership is required' using errcode = '42501';
  end if;

  insert into public.organisation_invitations as invitation
    (organisation_id, organisation_name, invited_by, invitee_email)
    values (target_organisation, organisation_label, actor, recipient)
    on conflict (organisation_id, invitee_email) where accepted_at is null and revoked_at is null
    do update set expires_at = excluded.expires_at, created_at = excluded.created_at,
      invited_by = excluded.invited_by, organisation_name = excluded.organisation_name
    where invitation.expires_at <= now()
    returning id into invitation_id;

  if invitation_id is not null then
    insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
      values (target_organisation, actor, 'organisation.invitation_created');
  else
    select id into invitation_id from public.organisation_invitations
    where organisation_id = target_organisation and invitee_email = recipient
      and accepted_at is null and revoked_at is null;
  end if;
  return invitation_id;
end;
$$;

create function food_identity.revoke_member_invitation(target_invitation uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  affected_organisation uuid;
begin
  if food_identity.verified_actor_email() is null then
    raise exception 'A verified account is required' using errcode = '42501';
  end if;
  update public.organisation_invitations as invitation set revoked_at = now()
  from public.organisation_memberships as membership
  where invitation.id = target_invitation and invitation.accepted_at is null and invitation.revoked_at is null
    and membership.organisation_id = invitation.organisation_id
    and membership.user_id = actor and membership.role = 'owner'
  returning invitation.organisation_id into affected_organisation;
  if not found then
    raise exception 'Invitation unavailable' using errcode = '42501';
  end if;
  insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
    values (affected_organisation, actor, 'organisation.invitation_revoked');
end;
$$;

create function food_identity.accept_member_invitation(target_invitation uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_email text := food_identity.verified_actor_email();
  invitation public.organisation_invitations%rowtype;
begin
  select * into invitation from public.organisation_invitations
  where id = target_invitation and invitee_email = actor_email for update;
  if not found or invitation.revoked_at is not null then
    raise exception 'Invitation unavailable' using errcode = '42501';
  end if;
  if invitation.accepted_by = actor then
    return invitation.organisation_id;
  end if;
  if invitation.accepted_at is not null or invitation.expires_at <= now() then
    raise exception 'Invitation unavailable' using errcode = '42501';
  end if;

  insert into public.organisation_memberships (organisation_id, user_id, role)
    values (invitation.organisation_id, actor, 'member') on conflict do nothing;
  update public.organisation_invitations set accepted_at = now(), accepted_by = actor where id = target_invitation;
  insert into public.organisation_audit_events (organisation_id, actor_id, event_type)
    values (invitation.organisation_id, actor, 'organisation.invitation_accepted');
  return invitation.organisation_id;
end;
$$;

create function public.invite_member(target_organisation uuid, target_email text)
returns uuid language sql security invoker set search_path = ''
as $$ select food_identity.invite_member(target_organisation, target_email) $$;
create function public.revoke_member_invitation(target_invitation uuid)
returns void language sql security invoker set search_path = ''
as $$ select food_identity.revoke_member_invitation(target_invitation) $$;
create function public.accept_member_invitation(target_invitation uuid)
returns uuid language sql security invoker set search_path = ''
as $$ select food_identity.accept_member_invitation(target_invitation) $$;

revoke all on function
  food_identity.invite_member(uuid, text), food_identity.revoke_member_invitation(uuid),
  food_identity.accept_member_invitation(uuid), public.invite_member(uuid, text),
  public.revoke_member_invitation(uuid), public.accept_member_invitation(uuid)
from public, anon, authenticated;
grant execute on function
  food_identity.invite_member(uuid, text), food_identity.revoke_member_invitation(uuid),
  food_identity.accept_member_invitation(uuid), public.invite_member(uuid, text),
  public.revoke_member_invitation(uuid), public.accept_member_invitation(uuid)
to authenticated;
