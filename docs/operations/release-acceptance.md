# Release acceptance (Phase 7 working label)
The original master register ends at phase 6. Phase 7 is an additional release-verification workstream, not a reclassification of prior scope.

| Gate | Required evidence | Failure behavior |
| --- | --- | --- |
| Source | Exact PR commit CI lint, typecheck, build, browser tests | Do not merge failing changes |
| Database | All versioned migrations reconciled, structural release gate passes, rollback business regression results | Stop release, preserve records |
| Identity | Signed-in browser tests using isolated approved staging accounts for owner/manager/member/outsider/reviewer; email delivery, password reset, expiry, revocation, cross-tenant denial | Stop release |
| Commercial | Actual sandbox payment reconciliation, tax professional approval, refund/credit-note and quantity checks | Disable unverified transaction capabilities |
| Compliance | Qualified reviewers verify scope, export requirements, document access and hold/release evidence | Do not certify or release products |
| Resilience | Verified backup and restoration in an isolated environment, concurrency and load, monitoring and error alerts | Stop release |
| Production | Approved production deployment only, exact domain and commit verified; no routine preview deployments | Roll back only with explicit safe release procedure |

Run `supabase/tests/release_security_gate.sql` after migrations using authorized DB access; never add a service-role key to browser or public CI logs. Run the existing rollback SQL scenarios, and record environment, commit, test result and date. Structural success does not prove row-level business isolation, vulnerability absence, real user sessions or external compliance. Do not mark the release complete until all gates have evidence.

## Phase 7–8 executable evidence
Local CI now includes a bounded 96-request HTTP smoke (8 workers, local loopback only). Run signed-in browser cases only with an isolated staging Supabase project and pre-provisioned verified fixture users. Set FOOD_OS_AUTH_E2E=1, FOOD_OS_E2E_ISOLATED=1, FOOD_OS_E2E_OWNER_ORG, FOOD_OS_E2E_OWNER_EMAIL/PASSWORD, FOOD_OS_E2E_OUTSIDER_EMAIL/PASSWORD, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and FOOD_OS_SITE_URL=http://127.0.0.1:3100 before building and running Playwright. Do not configure these secrets in source or untrusted PR jobs. Skipped authenticated tests are not evidence of success. See phase-8-recovery.md for the independent restore drill.

## Automated and isolated release checks
`npm run test:unit` runs exact-money, selection and URL configuration assertions in PR CI. Browser coverage includes keyboard navigation, viewport bounds and offline transaction refusal. For a disposable local Supabase-compatible Postgres instance with all migrations applied, set FOOD_OS_DISPOSABLE_DB=1 and FOOD_OS_TEST_DB_URL to its explicit loopback database URL, then run `npm run test:db:isolated`. Add `-- --concurrency` for the committed synthetic two-session contention fixture; discard the source DB afterward. To also exercise logical restore, provide FOOD_OS_RESTORE_DB_URL pointing to a distinct empty DB on the same local cluster and append `--restore` (install psql, pg_dump and pg_restore first). Never use a tunnel to a live database or real customer data. The runner fails on errors and checks restored RLS plus selected record counts; this is not a managed Supabase PITR or storage/auth recovery drill. Gateway is inactive by design; repeat manual confirmation tests are not webhook or external payment sandbox evidence. Whole-order and buyer-approved split dispatch are supported in code; both require verified credit and eligible reserved stock. Per-part claims and refunds have additional caps. Verify hosted schema and signed-in workflows before release.

PR CI includes a separate ephemeral PostgreSQL 17 job: applies all migrations from scratch, runs every rollback suite, commits synthetic stock fixtures for two concurrent independent database sessions and restores a logical dump into a distinct empty database. The minimal auth fixture only emulates database claims; this cannot certify Supabase Auth, API integration, hosted backup or storage. CI database credentials are disposable and unrelated to deployed services. Never use live secrets in this job.
