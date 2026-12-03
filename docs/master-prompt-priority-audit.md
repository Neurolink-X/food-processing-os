# Master prompt priority reconciliation — 3 December 2026
Evidence basis: merged PRs 1–9, pending PR 10 and delivery-status/operations documentation. No hosted migrations from PRs 7–10 or signed-in staging verification claimed.
| Priority | Module | Implemented scope | Still open |
|---|---|---|---|
| P0 | B2B commerce | RFQ, quotation, atomic checkout, budgets, FEFO, split shipment, buyer-approved backorders, incremental replenishment, repeat procurement; recurring schedule and worker in PR 10 | hosted migrations, activated monitored scheduler, rescheduled backorder agreements, partial funding, per-shipment exceptions |
| P0 | Buyer dashboard | real commitment metrics, approval policy, independent approval, saved suppliers, procurement history | authenticated staging, wider support and purchase workflow completeness |
| P0 | Product management | canonical bilingual ingredient/category identity and eligible offers | typed category attributes, variants, package units, price tiers, richer technical documents and regulatory classification |
| P0 | Business modes | operational ingredient, wholesale, agriculture, manufacturing, contract, private label, packaging services and trade entry points, multipurpose mode | B2C, D2C, machinery commerce must remain unavailable until functional; end-to-end mode-specific checkout |
| P0 | Manufacturing ERP | quote, agreement reference, pinned BOM, scheduled actual run, batch traceability | equipment registry, capacity allocation, maintenance, multi-run planning, yield/waste/cost reports |
| P0 | Quality management | batch release with independent reviewer, holds, recalls, evidence-linked lab services | structured laboratory result/inspection records, CAPA, chain of custody, secure reports and independent accreditation |
| P0 | Super admin | separate allowlists, business mode, evidence review, catalog identities, export review, fee/subscription control | granular administrative role/operation permissions, complete CRUD and operational dashboards |
| P0 | Finance | exact manual bank credit, reviewed UPI destination, external invoices, manual refund, commission accrual, renewal and entitlement | actual receivables/payables, credit notes, settlement records, reconciliation of deductions and refunds; payment gateway deliberately inactive |
| P1 | Notifications | audit events and recall notices | unified inbox, preferences, delivery retry, deduplication, email and push |
| P1 | AI intelligence | source-linked tenant research and versioned innovation workspaces, calculators | verified live ingestion, retrieval, role assistant, demand forecasting and validation |
| P1 | PWA | manifest, install, offline fallback, network indicator | bounded public catalog cache, drafts, camera QR/barcode, push and safe sync |
| P1 | Search | name/text search and canonical ingredient comparison | synonym dictionary, typo tolerance, typed filters, indexing and measured latency |
| P1 | UI/UX | localized responsive routes, dashboards and navigation | product detail breadth, premium visual system, actual device and accessibility testing |
Do not classify a module as verified complete solely on isolated CI. Production acceptance requires hosted schema, authenticated roles and real workflows, monitoring and external compliance where relevant. No unnecessary preview deployments.

## Fulfilment and device continuation
Split claims now select an actual shipment and apply an additional conservative pro-rata refund limit on top of confirmed credit. Shared header redesigned for phone, tablet and desktop, with accessible compact navigation, language selection and always-visible account entry. Shared footer remains install-aware; removed the unconditional installation notice on the homepage. Responsive browser regression covers ten representative public/auth routes at five widths. Full signed-in device coverage and actual Safari/Android installation remain outstanding.

## Search acceptance — PR 15
Reviewer-curated synonyms, bilingual name/substring matching, approximate name ranking, eligible-only category and offer filters, price range, MOQ, package mass, category-specific numeric specifications, sorting and pagination. SQL regression covers expiry, alias, typo and combined filters. Production-size latency/relevance benchmarking remains a separate release gate. No semantic embeddings or automatic synonym extraction.
