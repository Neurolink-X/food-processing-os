# Identity and organisations

## Environment

Provide the Supabase project URL, its publishable key and the canonical app origin through the variables in `apps/web/.env.example`. Use an HTTPS origin in staging and production. The account routes use HTTP-only cookies and the authenticated user's publishable-key session.

For the selected environment, enable email confirmations and configure the Supabase Site URL and exact allowed callback URLs at `/en/auth/callback` and `/hi/auth/callback`. Include the same paths with `?flow=recovery` for password recovery. Verify delivery using the actual deployment origin and a consenting test inbox. The PKCE links must be opened in the browser that started the request. Keep provider credentials out of source control.

## Permissions

| Actor | Access |
| --- | --- |
| Visitor | Public pages and sign-in routes |
| Authenticated account with a confirmed email | Create an organisation through the RPC |
| Organisation member | Read their membership and their organisation |
| Organisation owner | Member access, team invitations, invitation revocation and organisation audit events |

Organisation creation inserts its owner membership and audit event in the same transaction. Browser sessions have no direct write grants to identity tables. Commercial verification, delegated permissions, suspension UI and MFA are separate roadmap work.

## In-app team invitations

An owner creates an invitation using the recipient's email. The invitation appears under Team invitations after the recipient signs in with that verified address. Invitations expire after seven days. An owner can revoke a pending invitation from the organisation card. Accepting an invitation grants the member role and records the action in the same transaction. The workflow uses the account inbox. Email delivery is a separate integration.

## Verification

Use the transaction-only test in `supabase/tests/identity.sql` on a development Supabase database. It rolls back the synthetic users and organisations. The test checks verified owner creation and audit visibility, direct client write denial, invalid names, cross-tenant isolation and denial for anonymous and unverified callers.

The transaction-only test in `supabase/tests/team_invitations.sql` checks scoped visibility, case normalization, safe retries, owner-only creation and revocation, and denial for expired, revoked and unverified acceptance.

Run `npm run check` and `npm run test:e2e` at the repository root. The browser suite verifies localized routing, protected account entry and safe callback failures without provider credentials. Verify delivered confirmation and recovery emails in a configured environment before enabling public account onboarding.
