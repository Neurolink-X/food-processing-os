# Module ownership

The planned architecture is a modular monolith. Domain code belongs in `apps/web/src/server/modules/`. Keep public search projections and internal tenant data separate.

| Module | Owns |
| --- | --- |
| identity | Authentication integration, organisation membership and action permissions. |
| platform | Business modes, feature flags, administrative controls and audit events. |
| compliance | KYC, verification evidence, certification scope and product/activity/jurisdiction checks. |
| catalog | Taxonomy, specifications, variants, supplier offers and search indexing. |
| procurement | RFQs, versioned quotations, samples, purchase approvals and purchase orders. |
| commerce | B2B, B2C and D2C checkout, order lifecycle and returns. |
| inventory | Stock locations, food lots, stock movements and reservations. |
| sourcing | Farmer/FPO accounts, farms, harvest availability, collection and intake. |
| manufacturing | Contract/private-label projects, formulations, BOM and production. |
| quality | Inspections, lab workflows, quality release, lot genealogy and recalls. |
| packaging | Material specifications, packaging RFQs, printing and samples. |
| logistics | Rates, shipment records, cold-chain records and fulfilment tracking. |
| finance | Payment verification, invoicing, refunds, ledgers and settlement. |
| trade | International quotes, market-specific trade workflows and documents. |
| intelligence | Source-backed research, forecasting, calculators and AI assistance. |
| communications | Notification preferences, delivery, retries and deduplication. |

Commercial order state, inventory state, quality status, shipment state and payment status each have an owning module. Cross-module workflows exchange stable identifiers and preserve the evidence needed to audit an order or trace a recall.
