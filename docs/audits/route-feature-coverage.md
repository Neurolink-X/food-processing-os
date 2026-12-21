# Route and feature coverage matrix — Food Processing OS

**Baseline:** `main` at `8daac1fb0040a9df6dbc920699e479633a40c4b9` (21 December 2026 audit)

This matrix consolidates the existing route audit with the strategic PRD. Status terms:
- **Partial:** route/domain capability exists, but at least one important lifecycle or production verification gate remains.
- **Implemented, unverified:** code/test evidence exists, but current production role flow is not confirmed.
- **Pending:** no complete operational workflow evidenced; do not expose as active commerce.
- **Evidence pending:** repository describes the feature, but this audit did not independently verify its current live behavior.

| Route / feature | Primary users | Existing capability | PRD mapping | Gap / acceptance needed | Status |
|---|---|---|---|---|---|
| `/[locale]` | Visitor | Mode-aware homepage, grouped navigation, sourcing/manufacturing/quality journeys | Homepage, ecosystem discovery | Production screenshot review, real asset provenance, conversion tracking | Implemented, unverified |
| `/shop` | Consumer | Eligible fixed-price offers, single-offer direct checkout | B2C marketplace | Multi-product cart, genuine supplier media, expanded return flow; gateway remains inactive | Partial |
| `/catalog` | Buyer | Canonical bilingual ingredient catalogue, eligible offers, filters/search | B2B marketplace | Full typed attributes, regulatory classification, provenance and performance benchmark | Partial |
| `/catalog/offer` | Buyer | Eligible offer detail and public-safe fields | Product discovery | COA/nutrition/technical evidence access and positive hosted-data E2E | Partial |
| `/ingredients` | Buyer | Ingredient search, facets and technical filters | Ingredient sourcing | Application-level semantic discovery, measured large-catalog relevance | Partial |
| `/manufacturers` | Buyer | Manufacturer directory and bounded name/location search | Manufacturing discovery | Detailed capability, process, capacity and evidence profile | Partial |
| `/harvest` | Buyer/FPO | Harvest discovery and sourcing entry points | Agricultural sourcing | Farmer field onboarding, verified origin, forecast and buyer intake | Partial |
| `/services` | Buyer/provider | Laboratory and packaging provider/service discovery | Quality and packaging | Accreditation scope, structured results, packaging specification detail | Partial |
| `/label-studio` | Founder | Concept label/front-panel editor | Private label studio | Production-ready dielines, versioned approval, export and compliance review | Partial |
| `/learn` | Entrepreneur | Bilingual guides and knowledge pages | Knowledge centre | Source dates, source-backed research and maintained regulatory references | Partial |
| `/learn/:guideId` | Entrepreneur | Localized detail page for an individual bilingual practical guide | Knowledge centre | Verify unknown/invalid guide IDs, localized metadata, checklist interaction and mobile/keyboard behavior | Implemented, unverified |
| `/processing-cost` | Entrepreneur | Local calculators for yield, landed cost, break-even, capacity, ROI and related costs | Business intelligence | Saved scenarios, independently validated assumptions and verified live source data | Partial |
| `/account` | User/organisation owner | Authenticated account and organisation onboarding | Identity and organisation workspace | Live email delivery, recovery, MFA and signed-in production verification | Evidence pending |
| `/account/dashboard/:organisationId` | Org member | Organisation metrics/dashboard | Role dashboards | Role-specific task queues and complete role E2E | Partial |
| `/account/direct` | Buyer/consumer | Single-offer direct order workflow | Commerce | Multi-product cart; gateway stays inactive | Partial |
| `/account/rfqs` | Buyer/supplier | RFQ, quote, samples, orders, reservations, dispatch, cases | Procurement/commerce | Split workflow clarity, full exception paths and authenticated end-to-end | Partial |
| `/account/checkout` | Buyer owner | Negotiated quote/order checkout | Procurement | Multi-cart, partial funding and expanded finance integration | Partial |
| `/account/procurement/:org` | Buyer owner/manager | Budgets, approvals, recurring procurement controls | Procurement OS | Scheduler activation/monitoring, exception handling and staging E2E | Partial |
| `/account/supplier/:org` | Supplier | Listing and offer management | Supplier portal | Genuine media, richer technical docs, evidence expiry and complete onboarding | Partial |
| `/account/supplier/:org/stock` | Supplier/reviewer | Lots, stock, quality gates | Inventory/quality | Warehouse exception coverage, signed-in and concurrency verification | Partial |
| `/account/supplier/:org/stock/trace` | Supplier | Lot genealogy and recall context | Traceability | GS1 interoperability/public passport | Partial |
| `/account/manufacturing` | Buyer/manufacturer | Contract/private-label projects, quotes, BOM, agreements, schedules and actual runs | Manufacturing ERP | Connected lifecycle timeline, reschedule/cancel/multi-run/capacity exception coverage | Partial |
| `/account/manufacturing/capacity/:org` | Manufacturer | Equipment/capacity planning | Production planning | Multi-machine/multi-batch planning and authenticated workflow | Partial |
| `/account/services` | Buyer/provider/reviewer | Lab and packaging requests, review and report references | Laboratory/quality | Sample custody, structured results, report security and independent result review | Partial |
| `/account/sourcing` | Farmer/FPO/buyer/exporter | Harvest, collection, weighment, export quotes and document references | Farm-to-market/trade | Multi-warehouse/cold chain, freight, official document verification and multi-country rules | Partial |
| `/account/warehouses` | Warehouse operator | Receipts, movements and count observations | Logistics/warehouse | Split transfer, transfer-in-transit, inventory adjustment and damaged stock workflows | Partial |
| `/account/finance/:org` | Org owner/manager | Bank reconciliation, invoices, refunds, credit-note evidence and finance statements | Finance OS | Full accounting/receivables/payables; statutory issuance remains external | Partial |
| `/account/billing` | Owner/admin | Fee versions, commissions and subscription records | Monetisation | Wider entitlement enforcement; payment gateway intentionally inactive | Partial |
| `/account/research` | Org owner/manager | Source evidence and versioned innovation workspaces | Product innovation/intelligence | Automated verified ingestion, formulation studio and AI role assistant | Partial |
| `/account/control` | Platform admin | Scoped platform controls, user/org directory and capabilities | Super admin | Full operation-level CRUD, health/error dashboard and privilege E2E | Partial |
| `/account/disputes` | Independent reviewer | Case review and dispute workflow | Trust/support | Complete support SLA, evidence and authenticated reviewer coverage | Partial |
| `/account/notifications` | User | In-app notification inbox | Communications | Email/push provider delivery, retries and deduplication | Partial |

## Additional page-route coverage — complete localized page inventory

The following rows close the previously omitted route inventory. Dynamic identifiers are placeholders, not literal URLs. All private routes remain subject to authenticated tenant and capability checks; their presence does not imply production acceptance.


| `/account/analytics` | Org owner/manager | Tenant-scoped purchase, sales, checkout, manufacturing and shipment metrics | Business intelligence | Validate metric definitions, date boundaries and tenant isolation with signed-in data | Partial |
| `/account/audit/:organisationId` | Org owner / authorised auditor | Filtered organisation audit history | Governance and audit | Confirm retention, pagination and cross-tenant denial in authenticated E2E | Partial |
| `/account/business/:organisationId` | Org owner/manager | Business profile and organisation type updates | Organisation onboarding | Verify revision conflicts, approval state and role-specific write access | Partial |
| `/account/control/roles/:userId` | Platform root admin | Audited workspace-role correction and business assignment | Platform access governance | Verify least privilege, target-user identity and immutable change history | Partial |
| `/account/evidence` | Independent business reviewer | Supplier evidence review and publication eligibility | Supplier trust/compliance | Validate storage access, scope, expiry/revocation and reviewer separation | Partial |
| `/account/export-review` | Independent export reviewer | Export document review and status updates | International trade | Verify document provenance, destination rules and reviewer audit trail | Partial |
| `/account/master-catalog` | Catalogue administrator | Canonical identities, aliases and advanced catalogue management | Product data governance | Verify duplicate prevention, review authority and offer/RFQ compatibility | Partial |
| `/account/platform` | Platform root admin | Business-mode controls and revision-checked mode changes | Platform administration | Verify capability gates, audit history and preservation of existing commitments | Partial |
| `/account/reviews` | Independent business reviewer | Organisation business-profile review | Supplier/manufacturer trust | Verify reviewer independence, decision history and tenant-safe projections | Partial |
| `/account/services/laboratory/:requestId` | Lab provider / quality reviewer | Laboratory request, sample and result workflow | Laboratory and quality management | Sample custody, structured results, report permissions and independent release remain incomplete | Partial |
| `/account/supplier/:organisationId/direct` | Supplier owner/manager | Seller-controlled direct-offer management | B2C/D2C commerce | Validate mode eligibility, offer revisions, stock and exact checkout hand-off | Partial |
| `/account/supplier/:organisationId/specifications` | Supplier owner/manager | Supplier product specification maintenance | Catalogue and product compliance | Typed attributes, evidence attachment and reviewer/public projection need E2E | Partial |
| `/auth/:flow` | Visitor/user | Login, signup, forgot-password and reset flows | Identity and access | Verify OAuth/email callbacks, delivery, expiry, recovery and session revocation | Evidence pending |
| `/businesses/:businessId` | Visitor/buyer | Public business profile, source/contact references and discovery entry | Business discovery | Confirm source freshness, contact provenance and current business-mode gating | Implemented, unverified |
| `/manufacturers/:manufacturerId` | Visitor/buyer | Eligible manufacturer profile and manufacturing enquiry entry | Manufacturer matching | Capability, process, capacity and facility evidence remain incomplete | Partial |
| `/quote` | Visitor/buyer | Guided requirements builder and partner discovery | RFQ acquisition | Verify all sectors map to valid workflows and disabled modes stay unavailable | Partial |
| `/services/:serviceId` | Visitor/buyer | Eligible laboratory or packaging service detail | Service discovery | Confirm provider scope, expiry, public evidence boundaries and request eligibility | Partial |

## API route handlers — separate from page-route inventory

The page inventory above covers rendered App Router pages. API and route handlers are listed separately so a page-route count is not mistaken for API coverage.

| Handler | Purpose | Acceptance gap | Status |
|---|---|---|---|
| `/api/health` | Application liveness | Verify status contract and ensure no dependency secrets or internal details are exposed | Implemented, unverified |
| `/api/ready` | Dependency readiness | Verify bounded dependency probes, timeout behavior and degraded response contract | Implemented, unverified |
| `/[locale]/auth/callback` | Authentication callback | Verify state/PKCE, invalid code, redirect allowlist and session creation | Evidence pending |
| `/[locale]/auth/google/callback` | Google OAuth callback | Verify provider configuration, state validation, role assignment and error handling | Evidence pending |
| `/[locale]/auth/session` | Session endpoint | Verify same-origin/session behavior, expiry and revocation semantics | Evidence pending |
| `/[locale]/account/analytics/export` | Tenant-scoped analytics export | Verify role capability, tenant isolation, export size bounds and private data handling | Partial |
| `/pwa-icon/:size` | Dynamic PWA icon response | Verify supported sizes, content type and invalid-size rejection | Implemented, unverified |

## Capability status independent of routes

| Capability | Current position | Do not claim |
|---|---|---|
| Payment gateway | Intentionally inactive | Automatic collection, settlement or refund |
| Manual UPI/bank reconciliation | Implemented in repository | Bank API integration or payment proof from screenshot |
| Machinery marketplace | Not evidenced as complete | Active machinery checkout |
| Packaging business mode | Provider request/quote workflows exist | Complete packaging editor and fulfilment |
| B2C/D2C cart | Single-offer path exists | Multi-product cart |
| Lab accreditation | Evidence/review mechanisms exist | Automatic accreditation or certified testing |
| Supplier verification | Evidence and reviewer workflows exist | Blanket platform certification |
| AI research ingestion | Source-backed workspace foundations exist | Live autonomous verified market intelligence |
| Offline PWA | Manifest/install and fallback exist | Offline payment/order confirmation or safe sync |
| Performance targets | Defined targets and request efficiency work | Measured p75/p95 production performance |

## Manual route-review checklist

For each route, capture:
- [ ] English and Hindi route render and canonical URL.
- [ ] Correct public/private role and permission boundary.
- [ ] API/RPC/table ownership and no client-side privileged access.
- [ ] Loading, empty, error, denied, stale and offline states.
- [ ] Positive and negative data cases with exact database readback.
- [ ] Tenant isolation using an unrelated organisation.
- [ ] Mobile widths 320/360/390 and desktop 768/1024/1440/1920.
- [ ] Keyboard focus, labels, contrast and screen-reader semantics.
- [ ] No console errors or unnecessary duplicate network calls.
- [ ] Real production/staging screenshot and test evidence linked to exact commit.
