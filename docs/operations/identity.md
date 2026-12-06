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

## Business profiles and internal review

Owners can see their organisation roster and assign member or profile manager privileges. Members can read their organisation profile. Profile managers can save revisions. Owners can also save revisions and submit them for review. A pending review locks edits. Requested changes require a new profile revision before resubmission. Each review retains its submitted snapshot and records the decision, note and actor.

A trusted database operator assigns the platform reviewer role by inserting the selected verified account's user UUID into the private `food_identity.business_reviewers` table. Application users have no direct read or write access to this assignment table. Reviewers see the pending submissions in their account. Reviewers cannot decide a request for an organisation they belong to. Approval is an internal workflow result. Supplier licensing and regulatory verification require separate evidence checks.

Run `supabase/tests/business_workflow.sql` in development to test the roster, role permissions, cross-tenant isolation, stale revisions, repeat submission, approval and audit. The test rolls back all fixtures.

## Google OAuth (FoodZeno)
Create a Web application OAuth client in Google Auth Platform. Production JavaScript origin: https://food-processing-os.vercel.app. Google authorized redirect URI: https://ucrzosvzrvzppbnyjjqb.supabase.co/auth/v1/callback. In Supabase, enable Google and enter its client ID and secret directly in the provider dashboard. Set Site URL to https://food-processing-os.vercel.app and allow https://food-processing-os.vercel.app/en/auth/google/callback (single canonical callback for both languages). Keep existing email/recovery URLs. Confirm FOOD_OS_SITE_URL is the production origin. The OAuth server action preserves an allowlisted quote continuation using a short-lived HTTP-only cookie and PKCE. OAuth establishes identity only; organisation roles and review requirements are unchanged. Test both languages, new and existing users, denied consent, and quote continuation with a configured Google account before release.

## Personal and business account journey
Verified users with no organisation membership or platform privileges land on the localized homepage after Google/password/email confirmation. Existing organisation members and platform users land in the existing workspace. Role lookup uncertainty falls back to Account. All access remains enforced by the existing server/RLS permissions; navigation is not authorization. A normal account needs no organisation or platform approval for discovery. Direct checkout still uses the existing buying-organisation model: users explicitly set it up at checkout and return to the validated offer. Do not imply a separate personal order/address database exists. The admin directory already reads Auth users, including Google registrations. No new privileged grants or database migrations are introduced. The private session endpoint returns only a verified sign-in boolean and uses no-store.

### Role-aware landing and navigation
Root/delegated platform accounts land on the authorized administration centre; one configured organisation/member workspace lands on its existing dashboard; multiple workspaces use the account selector. Personal accounts, including an owner of a buying organisation without a configured business profile, land on the home page and use My account as their customer dashboard. Explicit business setup stays available. Only role/type-relevant navigation is shown; the existing RLS and RPC guards are still the authorization boundary. There is no separate generic worker role in FoodZeno: staff are organisation members/managers, and commercial provider approval remains separate from routing.

### Registration visibility
Production migration `20261206101029_platform_directory_registration_details` extends the existing permission-checked directory. Super Admin sees new accounts first, provider, registered/last sign-in time, display name and database-derived account category. Delegated directory operators receive the earlier basic records only. Display names are untrusted user-supplied text, never role claims. No duplicated account data or new Auth secrets are stored. Root administrator must be explicitly provisioned to an authorized verified identity; no public self-approval. Directory is refreshed on navigation/refresh, not a push notification feed.

### Order dispute administration
Order disputes is an independent review queue, not a refund execution or case settlement tool. An empty queue means no eligible open cases on that page; a failed RPC shows an explicit loading error. Review actions require confirmation that the note is shared with both parties. Existing conflict-of-interest, role, idempotency, and order-status guards remain authoritative. The admin shell uses bounded grids and removes public marketing footer while retaining Home and sign out. No new dispute permissions or schema changes are introduced. Isolated admin browser checks require approved staging fixture credentials.

### Mobile user management and role onboarding
The admin directory renders user cards at every viewport rather than squeezing seven columns. Root administrators can grant/revoke one scoped permission or restrict/restore app access directly on non-root user cards; every action still uses the existing audited RPC and explicit confirmation. No root promotion or changes to role security. Organisation owners invite and assign staff; business registration now explicitly distinguishes buying from business registration and takes business applicants directly to the existing profile form. Existing checkout continuation is unchanged. The workspace shows the recorded business review status; role routing does not imply approval. Root review access is separately delegated in the current model. Responsive coverage expanded to 18 public routes across five widths; private browser checks need configured isolated identities. The repository has 48 page modules; this change does not establish that all authenticated and parameterized pages have been individually visually verified.

### Super Admin role correction
From a verified non-root user card, open Assign or correct business & team roles. Root-only database RPCs read existing membership and write corrections with a reason and recorded actor. New business setup is only for a verified account with no memberships, with owner-authorized details. Existing owner can have business type corrected, which increments the profile revision and closes any pending old review as changes requested; new verification remains required. Staff corrections apply only to existing manager/member memberships; no owner transfer, arbitrary cross-organisation membership grants or self/root changes. Existing order records are unchanged. Login reads current database memberships; a single business goes to its dashboard, multiple workspaces go to the account selector. Do not apply the migration or deploy until regression tests pass.

Production migration applied as `20261206153232_admin_role_corrections`; the source filename matches hosted migration history. Root read and non-admin denial checks passed in a rolled-back production database transaction. No user roles changed during deployment.

### Workspace performance
Read-only React server render memoization deduplicates identity client, verified user lookup, permission lookup and account journey within the same render. Writable authentication clients and authorization mutations are not cached. The admin overview loads one dataset rather than four; directory, permissions and history are explicit tabs, with server-side capability guards. Organisation metrics, profile and review are fetched in parallel after membership verification. Sidebar links avoid speculative private queries and display a pending indicator. The public header skips redundant session requests on private routes (cosmetic only; server authorization remains authoritative). No persistent or cross-user private data cache; no database migration. Production authenticated timing requires isolated fixture/browser measurements.
