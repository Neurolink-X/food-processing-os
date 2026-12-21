# Food Processing OS

India-first, bilingual food-industry operating system for commercial ingredient sourcing, procurement, manufacturing, laboratory services, quality, agricultural trade and operational finance. This repository combines a modular Next.js application with PostgreSQL-backed domain workflows; it is not a finished retail marketplace or an independently certified food-safety system.

## Project status

| Area | Current repository scope |
| --- | --- |
| B2C / D2C | Seller-authorised fixed-price food packs, city-specific terms, single-offer checkout, shared FEFO reservation and manual UPI workflow |
| B2B procurement | RFQ, quote revisions, multi-supplier checkout, sample approval, buyer budgets/approvals, repeat procurement and recurring RFQ worker |
| Inventory and fulfilment | Quality-released FEFO lots, atomic stock reservation, approved backorders, split shipments, receipt, traceability, recalls, claims and capped manual refunds |
| Product management | Canonical categories, bilingual attributes, packaging variants, indicative tiers, synonyms and technical filters |
| Manufacturing | Contract/private-label projects, agreements, BOM revisions, production schedules, equipment, capacity and maintenance |
| Quality and services | Laboratory/packaging requests, sample intake, measured results, CAPA and independent verification |
| Agriculture and trade | Harvest and sourcing enquiries, collection, warehouse receipts, export records and reviewed evidence |
| Finance | Manual UPI/bank reconciliation, external invoices, commission terms, subscription periods, credit-note evidence and order commitments |
| Administration | Platform modes, verified account/organisation directory, scoped capabilities, app access restriction/restoration, audited display-name edits, independent reviewers, dispute review and audit records |
| Experience | English/Hindi, responsive navigation, PWA manifest/install flow, offline fallback, lightweight local illustrations and operational notification inbox |

These are implemented scopes, not claims of complete production acceptance. Multi-product retail cart, guest checkout, machinery commerce, variant-specific stock, automatic commercial price locking, partial funding, full accounting, Auth-provider session revocation and wider administrative mutation workflows, automated research/RAG, offline catalogue/drafts, QR scanning and external notification delivery need additional work. Track precise gaps in [master priority audit](docs/master-prompt-priority-audit.md) and [delivery status](docs/delivery-status.md).

## Architecture

```text
Browser / PWA (EN / HI)
  Next.js App Router + React + TypeScript + Tailwind
    Server Components / validated Server Actions
      Supabase Auth + publishable-key client
        PostgreSQL RPCs + constraints + RLS
          Tenant-scoped records and immutable audit events
```

Domain modules live in the web workspace; database writes use authorized RPCs with explicit role checks and transactional locking. Privileged functions are isolated from exposed public schemas. Public catalogue reads expose eligible offers, not private supplier evidence. No service-role key is required by the browser.

## Getting started

Prerequisites: Git, Node.js 24, npm 11 (see `.nvmrc` and root package manifest). For database verification also install PostgreSQL client tools and a disposable compatible local database.

```sh
git clone https://github.com/Neurolink-X/food-processing-os.git
cd food-processing-os
npm ci
cp apps/web/.env.example apps/web/.env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Public pages can run without database credentials; account and commercial data require a configured Supabase environment. Unavailable data must not be replaced with fabricated records.

### Environment

| Variable | Purpose |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Environment-specific Supabase project URL |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Publishable client key, not service-role key |
| FOOD_OS_SITE_URL | Exact canonical Auth origin, e.g. http://localhost:3000 |
| NEXT_PUBLIC_SITE_URL | Canonical public SEO origin when configured |

Set the Auth Site URL and exact English/Hindi callback URLs, enable verified email onboarding, configure recovery redirects and test email delivery. See [identity setup](docs/operations/identity.md). Keep secrets and real customer data out of Git, logs and browser bundles.

### Database

Use a separate development/staging project. Apply all SQL migrations in chronological order via the supported Supabase migration workflow; check migration history first. Do not replay an already applied migration or reset a live database. New migrations must pass [release acceptance](docs/operations/release-acceptance.md). Root admin/reviewer access is provisioned by a trusted database operator to verified user UUIDs; there are no default administrator credentials. Test fixtures are synthetic and roll back.

## Main routes

Replace `en` with `hi` for Hindi and use actual organisation/project identifiers.

| Route | Purpose |
| --- | --- |
| /en | Mode-aware homepage |
| /en/shop | B2C/D2C eligible fixed-price offers |
| /en/account/direct | Authenticated direct checkout |
| /en/catalog and /en/ingredients | Canonical catalogue, offers and filters |
| /en/harvest | Agriculture and trade |
| /en/manufacturers and /en/services | Manufacturing and lab/packaging discovery |
| /en/learn | Knowledge centre |
| /en/account | Verified account and organisations |
| /en/account/dashboard/:organisationId | Organisation dashboard |
| /en/account/rfqs and /en/account/checkout | Quotes, orders, inventory and fulfilment |
| /en/account/procurement/:organisationId | Budgets, approvals and recurring RFQs |
| /en/account/supplier/:organisationId | Product and stock management |
| /en/account/manufacturing | Production projects and capacity |
| /en/account/services | Laboratory and packaging requests |
| /en/account/finance/:organisationId | Reconciliation and credit-note evidence |
| /en/account/billing | Fee, subscription and commission settlement records |
| /en/account/control | Scoped administration |
| /en/account/disputes | Independent administrative dispute review |
| /en/account/notifications | Owner activity inbox |
| /api/health | Application liveness |

## Role and commerce model

Visitors can browse eligible public offers. Verified users can form organisations; owner, manager and member roles have distinct permissions. Buyer, supplier, manufacturer, farmer/FPO and service-provider workflows depend on organisation type and verified evidence. Platform root administrators delegate specific capabilities; independent business/export/quality reviewers have separate gates. Existing commitments remain accessible after mode changes. Unsupported commerce modes remain disabled rather than simulating checkout.

**Payments:** The gateway is intentionally inactive. Order-specific reviewed UPI details or bank references support manual transfer, independent exact-credit confirmation, fulfilment and recorded refunds. Never treat a screenshot or payment submission as settlement. Commission settlement records document external receipts only. The platform does not transfer funds, automatically deduct fees or certify GST returns.

## Development and verification

```sh
npm run lint
npm run typecheck
npm run test:unit
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:load:local
```

Playwright uses production build and configured browser projects; public responsive checks cover representative widths from 320px to 1440px. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE only for a locally managed executable. A browser viewport is not physical-device certification.

For isolated database verification, follow the release runbook. With a disposable local database containing all migrations, set FOOD_OS_DISPOSABLE_DB=1 and FOOD_OS_TEST_DB_URL to an explicit loopback URL and run:

```sh
npm run test:db:isolated
npm run test:db:isolated -- --concurrency
```

Run concurrency against a fresh disposable DB; it commits synthetic fixtures. Logical restore requires FOOD_OS_RESTORE_DB_URL pointing at a distinct empty local database and `--restore`. Never use live data. GitHub Actions applies migrations from scratch, runs SQL regressions, verifies reservation contention and restores synthetic records.

Authenticated browser tests require pre-provisioned isolated staging users and FOOD_OS_AUTH_E2E=1, FOOD_OS_E2E_ISOLATED=1, FOOD_OS_E2E_OWNER_ORG, FOOD_OS_E2E_OWNER_EMAIL/PASSWORD and FOOD_OS_E2E_OUTSIDER_EMAIL/PASSWORD. Supply the actual staging URL and publishable key. Skipped tests are not passes. Extend and verify manager/member/reviewer, all transaction journeys and physical devices before production.

## Deployment and operations

Deploy only a verified main commit to the approved Vercel production project. Avoid unnecessary previews. Reconcile hosted migration history, run release security/role gates, check canonical domain, health and error metrics. Verify backups and recovery in an isolated environment. Scheduler activation requires deliberate operator configuration and monitoring ([recurring procurement runbook](docs/operations/recurring-procurement.md)). PWA installation is browser-dependent; offline order/payment confirmation is prohibited.

Performance targets: mobile p75 LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1. These are targets, not measured production guarantees. Keep images appropriately sized, lazy-loaded with dimensions; original local illustrations must not be presented as actual facilities. Product images must have genuine supplier provenance.

## Repository layout and runbooks

| Path | Purpose |
| --- | --- |
| [apps/web](apps/web/README.md) | App Router, UI, translations and server modules |
| [supabase](supabase/README.md) | SQL migrations and rollback tests |
| [tests](tests/README.md) | Unit, browser and integration checks |
| [docs/architecture](docs/architecture/README.md) | Architecture and module ownership |
| [docs/operations](docs/operations) | Operating workflows and recovery |
| [docs/delivery-status.md](docs/delivery-status.md) | Evidence and limitations |
| [docs/master-prompt-priority-audit.md](docs/master-prompt-priority-audit.md) | Outstanding master requirements |

Key runbooks: [procurement](docs/operations/ingredient-procurement.md), [split fulfilment](docs/operations/split-fulfilment.md), [backorders](docs/operations/backorders.md), [manufacturing capacity](docs/operations/manufacturing-capacity.md), [refunds](docs/operations/order-cases-and-refunds.md), [external invoices](docs/operations/external-invoices.md), [release acceptance](docs/operations/release-acceptance.md) and [recovery](docs/operations/phase-8-recovery.md).

## Contribution and release policy

Use focused branches and reviewable pull requests. Preserve existing workflows; validate input on server and database, test permission denial, idempotency, exact monetary arithmetic, concurrency and responsive states. CI success on the exact commit is necessary but insufficient for release: hosted migration, authenticated end-to-end evidence, external compliance, monitored operation and rollback planning are mandatory. Do not mark an unfinished or unverified module as complete. Report real blockers and avoid artificial supplier data or credentials.

Unpaid direct orders can be cancelled before any active payment report, invoice or shipment; stock is released atomically, further payment/dispatch is blocked, and outstanding finance excludes cancelled orders. No scheduled expiry or automated refund is performed. Historical issued-order analytics remain gross commitments.

## 2026–2035 transformation
See [reference benchmark and major-route audit](docs/transformation-2026-2035.md). Run `node scripts/route-inventory.mjs` from the repository root to enumerate the checkout and static data-access hints. Full manual route review and production acceptance remain separate release gates.


## Product requirements and current-state audit

- [Implementation-grade engineering specification](docs/product/engineering-specification.md)
- [Current-state PRD gap audit](docs/audits/2026-12-21-prd-gap-audit.md)
- [Route and feature coverage matrix](docs/audits/route-feature-coverage.md)

These documents extend the existing delivery and release runbooks. They do not supersede migration history, operational evidence, or the release-acceptance gates.
