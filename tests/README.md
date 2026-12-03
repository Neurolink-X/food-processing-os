# Cross-module verification

Use `integration/` for multi-module, API and external sandbox contracts. Use `e2e/` for browser-based journeys and responsive or accessibility checks. Keep module-level unit tests alongside their implementation and SQL-level tests under `supabase/tests/`.

Run `supabase/tests/release_security_gate.sql` after migration application to detect unintended table access and public RPC exposure. Follow `docs/operations/release-acceptance.md` for release evidence; browser smoke tests are not authenticated E2E.
