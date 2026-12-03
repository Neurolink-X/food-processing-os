# Development instructions

The 43-section Global Smart Food Processing, Manufacturing & Commerce Ecosystem master specification is the product scope. Use [requirements register](docs/master-requirements.md), [delivery status](docs/delivery-status.md) and [module ownership](docs/architecture/README.md) before changing code. The register is a condensed index, not a replacement for detailed acceptance requirements.

Continue existing implementation; never reset working modules. Use original phases 0–6. Prioritize incomplete workflows and dependencies before adding new surface area. Each PR must update delivery status with actual frontend, backend, database, authorization, tests, evidence, defects, external dependencies and readiness. Do not equate compilation or smoke tests with complete signed-in workflows.

Use modular TypeScript, Next.js, Supabase PostgreSQL, RLS, server authorization, decimal-safe commercial calculations, atomic inventory transactions, idempotency and auditable events. Never expose secrets or confidential recipes, reports or finance data. Do not fabricate research, supplier verification, reviews, payments, tracking or certifications. AI cannot approve safety, legal compliance, payments or contracts. Preserve data when switching modes.

No unnecessary preview deployments. Release only after relevant automated and signed-in tests, migration verification and acceptance gates; report external blockers honestly. Maintain Hindi/English, accessibility, mobile-first and low-bandwidth support. Target p75 LCP <=2.5s, INP <=200ms, CLS <=0.1. Report added/deleted lines, tests actually run, and remaining work.
