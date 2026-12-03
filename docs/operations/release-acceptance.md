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
