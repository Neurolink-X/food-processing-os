# Food Processing OS — implementation-grade engineering specification

**Version:** 1.0  
**Date:** 21 December 2026  
**Status:** Baseline specification for phased delivery  
**Product identity:** Food Processing OS (repository UI and recent PRs also use the FoodZeno brand label; branding consistency is a separate tracked decision)

## 1. Purpose and delivery rule

This document converts the strategic PRD into implementable contracts for the existing modular Next.js application. It is not authorization to replace the current system with a greenfield build.

**Non-negotiable rule:** extend the existing domain modules, PostgreSQL RPCs, RLS policies, routes and workflows. Do not duplicate tables, bypass RPC authorization, weaken tenant isolation, activate unsupported business modes, change payment behavior, or run production migrations as part of an unrelated UI change.

The repository is an India-first bilingual food-industry operating system, not a generic grocery storefront and not a certified food-safety authority.

## 2. Current technical baseline

- Monorepo: npm workspaces; web app in `apps/web`.
- Runtime: Node 24.x, npm 11.x.
- Web: Next.js 16.5.0, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.
- Data/auth: Supabase SSR/client, PostgreSQL RPCs, constraints and RLS.
- Deployment: Vercel project `food-processing-os`, production branch `main`.
- Locales: `/en` and `/hi`.
- Domain modules live under `apps/web/src/server/modules/`.
- Existing test layers: unit tests, Playwright desktop/mobile, SQL rollback suites, ephemeral PostgreSQL migration/concurrency/restore workflow.
- Root scripts: `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, `npm run test:e2e`, `npm run test:db:isolated`, `npm run test:load:local`.

Architecture is a modular monolith. Keep public read projections separate from private tenant records. Browser code must never receive a service-role key.

## 3. Domain boundaries and ownership

| Domain | Owns | Must not own |
|---|---|---|
| identity | Auth integration, organisations, memberships, permissions | Product or order business rules |
| platform | Business modes, platform capabilities, feature controls, audit events | Tenant commercial records |
| compliance | KYC/evidence, certification scope, jurisdiction and expiry checks | Claims of certification without evidence |
| catalog | Canonical taxonomy, ingredient identities, specs, variants, offers, search | Private supplier evidence |
| procurement | RFQs, immutable quote revisions, samples, approvals, POs | Inventory quantity mutation |
| commerce | Checkout, order state, returns, claims | Payment settlement without evidence |
| inventory | Locations, lots, movements, reservations, FEFO | Quality release decisions |
| manufacturing | Contract/private-label projects, formulation/BOM, production plans and runs | Independent quality approval |
| quality | Inspection/lab evidence, holds, release, genealogy, recalls, CAPA | Supplier self-approval of own controlled evidence |
| packaging | Packaging specs, samples, artwork references, packaging RFQs | General ingredient inventory |
| sourcing | Farms/FPOs, harvest availability, collection and intake | Unverified farm-origin claims |
| logistics | Shipment, dispatch, receipt and cold-chain events | Commercial quote revision |
| finance | Payment reports, reconciliation, invoices, refunds, fees and settlement evidence | Automatic movement of funds unless a separately approved integration exists |
| trade | Export quotations, country requirements, documents and shipment evidence | Legal customs or certification determinations |
| intelligence | Source-backed research, calculators, forecasts and innovation workspaces | Uncited facts or fabricated market data |
| communications | Preferences, notification delivery, retry and deduplication | Cross-tenant message visibility |

Cross-domain workflows pass stable IDs and immutable revision references. Each status has one owning domain. A UI must not infer a successful state transition from local component state.

## 4. Core data and transaction invariants

1. Every tenant-owned row has an explicit organisation owner and database-enforced access policy.
2. Public catalogue queries expose only published, eligible offers and safe product attributes. Private supplier evidence, internal notes, buyer identity and unreleased quality reports never leak into public projections.
3. Commercial amounts use exact decimal/numeric arithmetic at the database boundary. No JavaScript floating-point total is authoritative.
4. Quote, offer, BOM, agreement, fee and subscription revisions are immutable once referenced by a downstream transaction. New terms create a new revision.
5. Checkout revalidates buyer permission, supplier eligibility, current offer/quote revision, MOQ, price, currency, availability and business mode inside the transactional boundary.
6. Inventory reservations and lot consumption are atomic, replay-safe and scoped to the correct organisation. Existing FEFO and traceability behavior remains intact.
7. A held, expired, recalled or unreleased lot cannot be reserved for eligible dispatch. Quality release is independent and evidence-backed.
8. Manufacturing runs pin the approved project/BOM revision and actual input lots. A completed run creates traceable output under hold until the independent quality workflow permits release.
9. A refund cannot exceed confirmed eligible credit less prior refunds and existing case limits. Reporting a payment is not settlement; a screenshot is not proof of credit.
10. No order, RFQ, quote, manufacturing project, test result or payment can be read or mutated by an unrelated tenant.
11. Exact retries return the original committed result; changed payloads on the same idempotency key are rejected.
12. Existing transactions remain accessible when a business mode is paused. Mode changes gate new requests, not historical records or outstanding obligations.
13. Admin powers are capability-scoped. Root/super-admin authority is distinct from delegated operational admin and reviewer roles.
14. Audit events are append-only and attributable to the verified actor and organisation context.

## 5. Feature contracts by ecosystem

### 5.1 Discovery and B2B marketplace
**Inputs:** query, locale, category, location, MOQ, currency, allowed technical filters and pagination cursor.  
**Output:** eligible product/offer projections with provenance, supplier public profile and explicit availability semantics.  
**Rules:** no fake stock, price, ratings, certification, supplier membership or response SLA. Search ranking must not override eligibility.  
**Acceptance:** EN/HI query and filters; typo/synonym regression; stable pagination; invalid/stale offer fails closed; tenant/private evidence never returned; measured query latency on representative data.

### 5.2 Supplier onboarding and sourcing
**Inputs:** organisation profile, supplier type, region, crop/ingredient capability, evidence documents and validity dates.  
**Output:** review state and explicitly scoped public capabilities after approval.  
**Rules:** farmer/FPO provenance requires evidence; seasonal supply is time-bounded; indicative commodity intelligence is labelled with source/date and is not a firm quote.  
**Acceptance:** owner-scoped edit, reviewer separation, expiry/revocation, public listing suppression, audit trail, buyer request and supplier response isolation.

### 5.3 RFQ, quotation and procurement
**Lifecycle:** draft request → submitted → supplier responses → immutable quote revisions → buyer selection → purchase approval → order/PO → fulfilment.  
**Rules:** seller cannot select its own quote; buyer owner/manager permissions follow existing policy; quote revision and exact totals are rechecked at selection and checkout; retries are idempotent.  
**Acceptance:** single/multi-supplier cases, no-response/expired quote, stale revision, MOQ failure, denied role, cross-tenant read/write, duplicate submission, concurrency and full EN/HI browser flow.

### 5.4 Manufacturing and private label
**Lifecycle:** project brief → requirements → manufacturer shortlist → commercial quote → buyer approval → external agreement reference → pinned BOM → capacity schedule → actual run → held output lot → independent quality review.  
**Rules:** enquiry/quote does not imply a signed agreement, reserved capacity, formula ownership, regulatory approval or production commitment. BOM does not consume stock; actual run does. Manufacturer cannot approve its own controlled quality release.  
**Acceptance:** version pinning, input/output balance, lot expiry/availability, exact retry, concurrent stock contention, cancellation/reschedule constraints, output hold and traceability.

### 5.5 Laboratory and quality
**Lifecycle:** service discovery → testing request → provider acceptance → sample custody/intake → test execution → structured results/report → independent review → quality decision.  
**Rules:** distinguish provider claim, accreditation evidence, test result and platform review. A report upload alone is not a quality release. Preserve chain of custody and report access controls.  
**Acceptance:** provider scope, sample identity and custody, result units/reference ranges, report revision, reviewer independence, hold/release/recall effects, tenant isolation and expiry.

### 5.6 Packaging and machinery
**Packaging:** material specification, dimensions/barrier/food-contact evidence, artwork/label revision, MOQ, sample and quote.  
**Machinery:** manufacturer, model, capacity, power/utility, installation, warranty, service coverage and quote.  
**Rules:** catalogue discovery is not proof of food-contact suitability or machine certification. Machinery commerce remains disabled until quote/order/fulfilment/returns are implemented and tested.

### 5.7 Finance and trade
**Finance:** retain the existing manual UPI/bank reporting and independent reconciliation model. Record invoice and credit-note evidence without representing the platform as issuing statutory tax documents. Keep gateway inactive.  
**Trade:** preserve versioned quote/currency/Incoterms references and document provenance. Do not infer HS classification, duties, FX rates, customs clearance or export compliance without verified source and jurisdictional review.  
**Acceptance:** exact amount/currency arithmetic, duplicate reference prevention, independent approvals, overpayment/underpayment, refund caps, tenant isolation and document expiry.

### 5.8 Intelligence and calculators
Calculators use explicit user inputs and show formula, units, assumptions, rounding and limitations. Research outputs cite source, capture date and confidence; stale or missing sources are visible. AI-generated suggestions are drafts, never automatic product, compliance, payment or quality decisions.

## 6. API and UI implementation conventions

- Keep server-only access in domain modules and server actions/route handlers.
- Validate input at the boundary with explicit schemas and reject unknown or malformed values.
- Call authorized database RPCs for state-changing operations; do not reproduce transactional rules in the browser.
- Use typed domain results with stable error codes; map errors to clear bilingual messages.
- Every async view implements loading, empty, stale, denied, offline and retryable-error states as applicable.
- Use pagination for unbounded records; avoid loading every admin dataset before a capability is selected.
- Deduplicate identical reads within a render/request where safe. Do not introduce persistent private-data caching without a documented tenant-safe cache key and invalidation model.
- Use accessible labels, keyboard operation, visible focus, semantic headings and contrast-compliant states.
- Preserve current routes and query continuation unless a redirect is explicitly tested.
- Images must have known provenance. Illustrative imagery must not be represented as a real supplier, factory, certificate or product.

## 7. Security and privacy acceptance

- RLS tests for owner, manager, member, supplier, buyer, provider, reviewer, delegated admin, root admin and unrelated tenant.
- Negative tests for guessed IDs, altered organisation IDs, stale revisions, expired evidence and privilege escalation.
- No secrets, access tokens, service-role keys or personal data in logs, source, test snapshots or public build output.
- Uploads enforce size/type limits, private storage, signed short-lived access and malware/content validation where supported.
- Rate-limit authentication, search, RFQ submission and sensitive mutations.
- Audit sensitive administrative grants, revocations, approvals, mode changes, finance actions and quality decisions.
- MFA and external identity/email delivery remain deployment acceptance items until tested against the real configured provider.

## 8. Performance, reliability and accessibility targets

| Measure | Target | Measurement rule |
|---|---:|---|
| LCP | ≤ 2.5 s | real-user mobile p75 |
| INP | ≤ 200 ms | real-user p75 |
| CLS | ≤ 0.1 | real-user p75 |
| Standard API | ≤ 600 ms | p95, excluding long-running jobs |
| Search | ≤ 500 ms | p95 on representative indexed data |
| Route interaction | no blocking full-page reload for ordinary navigation | browser trace and device test |
| Availability | define SLO after baseline telemetry | do not invent an uptime guarantee |

Use image sizing, lazy loading, route-level code splitting, pagination, database indexes and request deduplication only when measured. Test 320/360/390/768/1024/1440/1920px, keyboard-only navigation and a low-end Android/slow-network profile. Targets are not claims of current measured performance.

## 9. Release and migration policy

A feature is not production-ready because a component renders or CI passes.

Required release evidence:
1. Exact commit lint, typecheck, unit, build and browser checks.
2. Database migration from clean state plus rollback/business regression.
3. Hosted migration history reconciliation before any production migration; never reset or replay a live database.
4. Signed-in isolated staging journeys for all relevant roles and unrelated-tenant denial.
5. Exact API/database readback and audit-event verification.
6. Backup/restore, concurrency and bounded load evidence for material transaction changes.
7. Vercel deployment READY on the intended production commit and canonical domain.
8. Health, logs and error monitoring after release.
9. Compliance or accreditation verified by qualified people where the workflow depends on it.

Do not create routine preview deployments. Do not activate a payment gateway, scheduler, business mode, machinery checkout, or external notification provider without an explicit scoped implementation and acceptance.

## 10. Phased implementation plan

### P0-A — Release confidence and platform foundations
- Reconcile hosted migration state and environment configuration.
- Complete isolated authenticated E2E for owner/manager/member/supplier/provider/reviewer/admin and outsider.
- Validate email confirmation/recovery and Google OAuth callback on production configuration.
- Resolve capability-level admin CRUD and audit coverage.
- Add route-level health/error visibility without leaking secrets.
- Establish real-user performance and accessibility baseline.

### P0-B — Commercial vertical completion
- Catalogue detail: technical specifications, provenance and controlled documents.
- Supplier/manufacturer profile and capability/capacity matching.
- RFQ → quote → approval → PO → shipment → receipt/claim journey.
- Complete buyer/supplier task queues and empty/error states.
- Complete manufacturing project timeline and controlled stage transitions.
- Complete lab sample custody, structured results and independent quality decision.

### P1 — Differentiation and operations
- Formulation/innovation versioning and private-label label review.
- Packaging material/artwork lifecycle.
- Warehouse transfer, cold-chain and cycle-count gaps.
- Notification delivery with preferences, retries and deduplication.
- Source-backed market intelligence and saved calculator scenarios.
- Export document and shipment milestone completion.

### P2 — Expansion only after evidence
- Machinery commerce.
- Multi-product B2C/D2C cart and expanded returns.
- Forecasting, AI assistance, integrations, QR/GS1 interoperability and enterprise APIs.
- Multi-country tax, currency and jurisdiction support.

## 11. Definition of done per feature

A feature ticket must identify: user and role, route, domain owner, current table/RPC, state transition, invariants, failure states, migration need, telemetry, unit/SQL/browser tests, rollback plan and evidence link.

Acceptance checklist:
- [ ] Existing behavior and callers inventoried before edits.
- [ ] No duplicate domain table/RPC or parallel state machine.
- [ ] Authorization enforced server-side and in RLS.
- [ ] Positive, negative, replay, concurrency and cross-tenant tests.
- [ ] EN/HI copy and responsive states.
- [ ] Loading/empty/error/denied/offline behavior.
- [ ] Lint, typecheck, unit, build and browser tests on exact commit.
- [ ] Migration/release gates completed when applicable.
- [ ] Production deployment and authenticated workflow evidence recorded.
- [ ] Documentation and delivery-status updated with honest state.

## 12. Explicit exclusions until separately approved

- No payment gateway activation or automatic fund movement.
- No fabricated product prices, stock, reviews, certificates, supplier identities or factory photos.
- No claim that platform verification equals FSSAI, ISO, laboratory accreditation or government approval.
- No automatic quality release, customs clearance, tax determination or legal advice.
- No destructive schema reset, live data rewrite, broad role grant or unreviewed migration.
- No removal of existing routes, checkout, RFQ, traceability, finance or admin functionality merely to simplify UI.
