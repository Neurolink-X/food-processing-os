# Master requirements register
Baseline: user specification, 3 December 2026. All 43 sections remain in scope. This is a condensed traceability register; detailed user requirements remain authoritative. No row implies completion. See delivery-status.md for evidence.

| ID | Requirement and acceptance scope | Phase |
| --- | --- | --- |
| 01 | India-first farm-to-consumer operating system: B2B/B2C, sourcing, ERP, private label, quality, supply chain, trade, intelligence; all stakeholder types | 0–6 |
| 02 | Real integrated workflows, responsive accessible multilingual UX, low cost, no fabricated evidence or placeholders | 0–6 |
| 03 | Admin-configurable 12 modes: ingredients, B2C, agriculture, wholesale, manufacturing, contract, private label, packaging, trade, machinery, D2C, multipurpose; adapt navigation, search, onboarding, checkout, dashboards without deleting data | 0–3 |
| 04 | Dynamic taxonomy/attributes and regulatory publication gates: fruit, vegetable, botanical, spices, grains, functional ingredients, finished food, packaging, machinery, lab equipment | 1–2 |
| 05 | All stakeholder and staff roles, departments, granular permissions, email verification, reset, sessions/devices, MFA, invitations, KYC, approval, suspension/recovery, audit, server authorization | 0 |
| 06 | Compact premium homepage, verified suppliers, sourcing/RFQ/manufacturing/packaging/export/knowledge navigation, Hindi/English, themes, mobile navigation | 0–6 |
| 07 | Permission-aware bilingual typo/synonym/application/specification search, suggestions, history, filters for price/MOQ/location/certifications/capacity/lead time, semantic search when justified | 1 |
| 08 | Master products separated from supplier offers, variants, price tiers, specifications and lots; media, origin, composition, grade, mesh, moisture, nutrition, allergens, microbial/contaminant limits, solubility, applications, storage, shelf life, COA/TDS, HSN/GST, units and conversion | 1 |
| 09 | Bulk/wholesale and repeat procurement, negotiated pricing, budgets/approvals, scheduled deliveries, partial/backorders, multi-supplier checkout, atomic reservations, invoices, credit, refunds/disputes, performance | 1 |
| 10 | Structured RFQ requirements, eligible matching, revisions, landed-cost comparison, negotiation, expiry, approval and PO conversion | 1 |
| 11 | Free/paid sample lifecycle, tracking, lab evaluation, golden sample, rejection/CAPA and approved sample linkage | 1 |
| 12 | Farmer/FPO verification, farms, crops, forecasts, seasonal offers, demand, collection, weighment, quality acceptance, transport, payment, repeat agreements, sourced historical prices | 3 |
| 13 | Contract manufacturing wizard, capability/capacity matching, quotes, setup charges, samples/pilot, NDA/formula ownership, agreements, milestones, quality, packaging, dispatch and settlement | 2 |
| 14 | Private-label launch from formulation through sale and repeat production; brand/label drafts, packaging preview/editor, trademark checks, barcode/SKU, cost/margin/break-even calculators | 2 |
| 15 | ERP: orders, scheduling, machines/workers, MRP, versioned BOM, substitutions, yields/losses, configurable process steps, maintenance/calibration/sanitation, cost and productivity analytics | 2 |
| 16 | Supplier qualification, specifications/sampling, inspections, COA/lab documents, allergens, sanitation, calibration, environment, nonconformance/CAPA, complaints, HACCP records, quality states and authorized release gates | 2 |
| 17 | Farm-to-buyer genealogy, split/blend/repack, approved public QR, forward/backward trace, recall impact, quarantine, notifications and resolution with privacy | 2–3 |
| 18 | Verified lab accreditation/scope, service catalog/pricing, sample custody, test status, reports, certificate verification, retesting and complaints | 2 |
| 19 | Packaging catalog, size/material/food-contact evidence, custom print, MOQ/tiers, design upload/preview, comparison, samples/RFQs and quantity calculations | 2 |
| 20 | Multi-warehouse/location, raw/finished/packaging lots, receiving, transfers, damage/quarantine, reconciliation/cycle counts, barcode, reorder/safety stock, expiry/slow stock, valuation, FEFO, auditable ledger | 3 |
| 21 | Local/intercity/bulk/cold/international freight, partial/full truckloads, quotes, volumetric weight, booking/pickup, tracking, POD, temperature, claims/exceptions/reverse logistics; no invented rates | 3 |
| 22 | International buyer and export-ready profiles, HS, currencies, RFQ, Incoterms, invoices/packing/origin/phytosanitary/shipment documents, destination rules, payment terms, sourced trade trends and professional verification | 5 |
| 23 | Evidence-based demand, production, prices, competition, capacity, trade, costs, seasonality, policy and differentiation; official/licensed sources with date, period, geography, methodology, confidence, limits; no fake forecasts | 4 |
| 24 | Role-specific AI for buyer, manufacturer, entrepreneur, farmer and compliance; authoritative RAG, tenant isolation, injection defenses, human approval; no autonomous consequential decisions | 4 |
| 25 | Innovation studio: concepts, ingredients, experimental formulations, verified nutrition, versioning, scaling, costing, pilot, sensory/shelf-life studies, lab and technologist collaboration | 4 |
| 26 | Raw material, yield/moisture/loss/output, unit cost, packaging/labour/energy/freight/landed cost, wholesale/retail/distributor margin, contribution, break-even, working capital, ROI, export price, payback/capacity; scenario sensitivity and correct profit distinctions | 4 |
| 27 | UPI/bank/gateway/PO/advance/milestone/credit/COD as applicable, verified reconciliation, refunds, invoices/notes, commissions, settlements, receivables/payables, ledger, licensed providers and signed idempotent webhooks | 1–5 |
| 28 | Supplier/manufacturer dashboard: real sales, products, lots, orders, RFQ, customers, production, quality, capacity, pricing, shipment, finance, staff, complaints | 1–3 |
| 29 | Buyer dashboard: orders, quotes, samples, saved suppliers, comparisons, repeat orders, projects, documents, approvals/budgets, invoices, payments, support and teams | 1–3 |
| 30 | Admin control centre: modes, users/orgs, verification/KYC, catalog, taxes, orders/RFQs, production, compliance/recalls, disputes/refunds, commissions/settlements, plans/content, notifications/search/AI/research, audits/infra/security/flags/regions, critical approvals | 0–6 |
| 31 | Applicable FSSAI, labels, packaging, Legal Metrology, GST/HSN, agriculture, organic, IEC/APEDA, destination, privacy/consumer/ecommerce rules; dated sources, expiry gates, no unsupported claims or false approval | 0–5 |
| 32 | Supported Next/React/TS/Tailwind/PWA, modular monolith, Postgres/Supabase/RLS/RPC, jobs/events, Vercel, storage/CDN, logs/monitoring, CI, separate environments, quota/commercial-use review | 0–6 |
| 33 | Normalized indexed relational entities across identity, catalog, sourcing, manufacturing, quality, inventory, procurement, finance, trade, research, support and audit; FK/unique/transaction constraints and exact decimals | 0–6 |
| 34 | Auth/RLS/tenant isolation, validation, rate limits, CSRF/XSS/SQLi, quarantine uploads/signed access, webhook signatures, idempotency, secrets, dependency scans, encryption, backup/restore and disaster recovery | 0–6 |
| 35 | p75 LCP <=2.5s, INP <=200ms, CLS <=0.1; SSR/prefetch/streaming, immediate feedback, image optimization, caching, indexes/pagination, deduplication, virtualization, low-end/slow-network testing | 0–6 |
| 36 | Installable PWA, icons/splash, iOS guidance, offline public cache/fallback, network indicator, drafts, safe sync, push, touch and camera barcode/QR; no offline financial confirmation | 0–6 |
| 37 | Metadata/canonical/sitemap/robots, product/org schema, breadcrumbs, OG, localized SEO, useful education, no spam or fake testimonials | 1–6 |
| 38 | Configurable commissions, subscriptions, manufacturing/private-label/lab/packaging/logistics fees, enterprise/ERP/export/intelligence monetization, disclosed effective-dated regional fees | 1–6 |
| 39 | In-app/email/push and optional SMS/WhatsApp, quote/order/payment/production/quality/expiry/recall/shipment notifications, preferences, delivery logs, retries and dedupe | 1–6 |
| 40 | Unit/integration/API/DB/RLS/auth/E2E/mobile/accessibility/payment/concurrency/webhook/trace/recall/rejection/load/restore tests, failure and offline cases | 0–6 |
| 41 | Original phases 0 foundation; 1 commercial MVP; 2 manufacturing; 3 farm/supply chain; 4 AI/intelligence; 5 international; 6 enterprise optimization | 0–6 |
| 42 | Completion requires frontend/backend/DB/auth/validation/errors/loading/empty states/responsive/tests/integration/calculations/security/docs; report external blockers | 0–6 |
| 43 | Maintain requirements, architecture, migrations, design, integration, testing, defect fixes, staging/release gates and evidence-based status matrix; preserve working code | 0–6 |

## Next dependency sequence
Based on merged PR #2 and delivery status, not a fresh end-to-end audit:
1. Buyer-side receiving and quality acceptance linked to existing FPO collection and weighment; reject duplicates, enforce tenant permissions and preserve genealogy.
2. Warehouse locations, auditable stock movements, FEFO and transfer/receiving integration; concurrency and recall regression tests.
3. Carrier and cold-chain workflows with actual evidence, exception handling and no fake tracking.
4. Close phase 1 gaps and phase 2 manufacturing, lab and packaging gaps before claiming phase completion. Phase 4/5 research and trade require verified sources and professional checks.
5. Signed-in staging, provider email, qualified reviewer onboarding, payment/invoice compliance, recovery and load testing remain release gates.

For every implementation PR, map changed workflows to requirement IDs and update delivery-status.md. Keep the original phase numbers. Do not deploy previews unnecessarily.
