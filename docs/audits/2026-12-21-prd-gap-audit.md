# Food Processing OS — current-state PRD gap audit

**Audit date:** 21 December 2026  
**Repository:** `Neurolink-X/food-processing-os`  
**Baseline branch:** `main`  
**Baseline commit:** `8daac1fb0040a9df6dbc920699e479633a40c4b9`  
**Production deployment:** Vercel deployment `dpl_CGzY9PsJXWGcxwXB3Kajq6SXjvRj`, READY, production target, commit above  
**Canonical Vercel domain:** `food-processing-os.vercel.app`

## 1. Executive findings

The earlier note that PR #20 was unmerged is stale. PR #20, “Reference-led food processing homepage and expanded public page content,” is **closed and merged**. It added the reference-led homepage and route-specific bilingual content.

The repository has continued evolving. The latest merged PR at the production baseline is #35. PR #36 is open and targets `main`; its workflow run is completed successfully. It focuses on private workspace request efficiency and on-demand admin datasets. It is not merged and is not included in the current production baseline.

This is an existing substantial modular product, not an empty website. README and delivery-status evidence describe procurement, RFQs, quote revisions, samples, FEFO inventory, split fulfilment, traceability/recalls, manufacturing projects/BOM/production, lab and packaging service requests, farm/FPO sourcing, export records, manual finance reconciliation, admin capabilities and bilingual PWA experience.

The strategic PRD therefore needs **gap closure and evidence-based completion**, not a rewrite or a second marketplace data model.

## 2. Verified repository and deployment facts

| Item | Observed state |
|---|---|
| GitHub repository | `Neurolink-X/food-processing-os` (public) |
| Default branch | `main` |
| Current production commit | `8daac1fb0040a9df6dbc920699e479633a40c4b9` |
| Current production commit message | Merge PR #35 — responsive user management and guided role onboarding |
| PR #20 | Merged; homepage and nine public-route content changes |
| Latest open PR | #36, workspace request efficiency |
| PR #36 head | `23cc090e93893e21e5dd4cad7aa2834d4816e210` |
| PR #36 CI | GitHub Actions workflow completed successfully at audit time |
| Production deployment | Vercel state READY; production target |
| Production alias | `food-processing-os.vercel.app` |
| Framework/runtime | Next.js 16.5.0, React 19.3.1, Node 24.x |
| Database/auth | Supabase/PostgreSQL, RPC and RLS architecture |
| Locales | English and Hindi |
| Payments | Gateway intentionally inactive; manual UPI/bank evidence and reconciliation |
| Migrations | README describes 59 migrations in earlier project context; exact current migration count and hosted migration reconciliation were not re-enumerated in this audit |

Vercel control-plane records confirm the deployment READY and aliased to the canonical Vercel domain. Direct public-page browser retrieval was not available in this audit session; therefore this report does not claim a successful visual production walkthrough, signed-in production test, or live Core Web Vitals measurement.

## 3. What is already present

| PRD ecosystem | Existing implementation evidence | Correct status |
|---|---|---|
| B2B marketplace | Canonical catalog, eligible offers, supplier discovery, product filters, RFQs, quote revisions, buyer selection | Partially implemented; authenticated production flow pending |
| Agricultural sourcing | Farmer/FPO harvest offers, sourcing enquiries, collection/weighment and warehouse receipt flows | Partially implemented; field onboarding, buyer intake and cold-chain gaps |
| Manufacturing | Contract/private-label requests, manufacturer directory, BOM revisions, agreements, scheduled actual runs, equipment/capacity | Partially implemented; complete project lifecycle and signed-in acceptance pending |
| Product innovation | Research evidence, versioned innovation workspaces and local calculators | Partially implemented; formulation/editor, verified ingestion and scenarios remain gaps |
| Private label | Manufacturer RFQ and concept label studio | Partially implemented; production artwork, compliance review and complete launch lifecycle missing |
| Laboratory/quality | Provider directory, testing/service requests, evidence review, sample/report references, holds and release mechanisms | Partially implemented; real sample custody, structured lab results, accreditation evidence and signed-in workflow pending |
| Packaging | Provider discovery, packaging requests/quotes and packaging business mode | Partially implemented; specs, artwork, variants and complete sample/production flow missing |
| Machinery | Equipment registry and capacity planning exist for manufacturing operations | Machinery marketplace and commerce not implemented; keep mode disabled |
| Knowledge centre | Bilingual learning pages and processing calculators | Partially implemented; source-backed research and broader calculator scenarios remain |
| Finance | Manual UPI/bank reports, exact reconciliation, invoices, refunds, fee/commission records and subscription periods | Partially implemented; full accounting and automated gateway deliberately excluded |
| Administration | Scoped platform capabilities, user/org management, review queues, audit history, disputes and dashboards | Partially implemented; granular CRUD and authenticated role coverage remain |
| Notifications | In-app operational notification inbox and audit-event notices | Partially implemented; external delivery, retry/deduplication and push remain |
| International trade | Export enquiries, versioned quotes, currencies and document references | Partially implemented; verified export documents, freight, FX and destination compliance remain |
| PWA | Manifest, install flow and offline fallback | Partially implemented; bounded offline catalog/drafts, QR and push remain |

## 4. Priority gap register

### P0 — Must close before claiming the platform is production-ready

| Gap | Required work | Existing behavior to preserve | Release evidence |
|---|---|---|---|
| Authenticated journey verification | Owner, manager, member, supplier, manufacturer, provider, reviewer, delegated admin, root admin and outsider journeys | Existing SSR auth, membership and permission RPCs | Isolated signed-in Playwright + RLS/API tests |
| Hosted schema confidence | Reconcile applied migrations and structural/security gates | Existing live records and migration history | Hosted migration inventory, no destructive reset |
| Supplier trust and evidence | Complete evidence upload, review scope, expiry/revocation and public eligibility | Current review workflow and private evidence boundary | Role/RLS tests and signed-in lifecycle |
| Catalogue completeness | Rich product details, technical attributes, source/provenance and controlled documents | Existing canonical identities, offer eligibility and search | Positive/negative public projection and stale-offer tests |
| RFQ-to-order vertical | Complete buyer/supplier task queues and shipment/receipt/claims workflow | Quote revisions, MOQ, budgets, approval, FEFO and idempotency | Full multi-role E2E + DB concurrency |
| Manufacturer capability matching | Profile details, capacity and process fit | Existing manufacturer directory and manufacturing projects | Real data and capability/permission tests |
| Manufacturing lifecycle | Clear project stage timeline, BOM/version controls, scheduling and exception paths | Existing agreements, pinned BOM, actual run and lot traceability | Actual run, retry, stock contention and held output tests |
| Lab and quality workflow | Sample custody, structured test results, report access and independent quality decision | Existing quality holds, reviewer gates and traceability | Provider/reviewer/buyer signed-in test |
| Admin capability completeness | Operation-level permission matrix and safe CRUD coverage | Separate root admin, delegated admin and independent reviewer | Negative privilege escalation + audit tests |
| Performance and accessibility baseline | Measure mobile p75, route interaction, slow network and keyboard flows | Existing route structure and request-deduplication work | Browser traces + RUM once sample is sufficient |

### P1 — Differentiation and operational completeness

- Formulation and product development studio with versioned ingredient/formula/specification data.
- Private-label launch timeline: artwork revision, label review, pilot, sample approval, production readiness.
- Packaging specification editor and sample/approval workflow.
- Warehouse split transfers, transfer-in-transit, cycle-count discrepancy resolution and cold-chain events.
- Notification delivery providers with preferences, retries and deduplication.
- Source-backed research ingestion, saved calculator scenarios and transparent assumptions.
- Export document verification, freight milestones and jurisdiction-specific checks.
- Complete support workflow and SLA visibility.

### P2 — Defer until P0/P1 evidence exists

- Machinery marketplace checkout and fulfilment.
- Multi-product B2C/D2C cart and expanded returns.
- Demand/supply forecasting and AI role assistants.
- QR/GS1 public traceability interoperability.
- Multi-country tax/compliance, deeper currency and enterprise API integrations.
- Offline order drafts/sync and push notifications.

## 5. Product and engineering risks

1. **False completeness:** many modules have database and UI scaffolding, but the delivery register repeatedly marks signed-in production workflows pending. Keep status labels honest.
2. **Trust and compliance:** a supplier listing or uploaded certificate is not proof of current accreditation or product compliance. Use scope, issuer, expiry and independent review.
3. **Transaction safety:** existing RFQ, quote, stock, payment and refund rules are the product's core value. No UI rewrite may bypass their transactional RPCs.
4. **Tenant isolation:** admin and cross-organisation screens need server-side capability checks plus RLS, not frontend-only hiding.
5. **Operational claims:** no gateway, automatic funds movement, external email/push delivery or monitored scheduler should be claimed active without provider-level verification.
6. **Visual vs functional debt:** homepage/reference design is merged, but product detail, profile quality, genuine imagery and authenticated workspace UX still need completion.
7. **Performance assumptions:** PR #36 improves request efficiency but performance targets remain targets until real p75/p95 data is measured.
8. **Brand consistency:** repository README and PR descriptions use FoodZeno as the UI/product label while the strategic PRD says Food Processing OS. Decide the canonical brand before further logo/copy work; do not silently rename routes or app identifiers.

## 6. Recommended execution order

1. Finish PR #36 review and merge only if its exact commit remains green and its diff preserves permissions and request behavior. Do not mix it with this PRD work.
2. Reconcile hosted migration state and create an isolated authenticated test matrix.
3. Complete P0 catalogue → RFQ → quote → approval → order → shipment → receipt/claim.
4. Complete manufacturer profile/capability → project → BOM → schedule → actual run → quality release.
5. Complete lab sample custody and structured result/review lifecycle.
6. Complete operation-level admin permissions and audit evidence.
7. Measure performance/accessibility and fix the largest verified bottleneck.
8. Start P1 product innovation, packaging and intelligence work only after the P0 release gates pass.

## 7. Explicit no-regression constraints

- Preserve existing authentication, business modes, organisation membership and permission semantics.
- Preserve RFQ/quote revision, MOQ, buyer approval, checkout, manual payment reconciliation, refund limits and order history.
- Preserve atomic FEFO reservation, lot genealogy, holds, recalls, split shipments and warehouse ownership.
- Preserve manufacturing BOM pinning, stock consumption, output holds and independent quality release.
- Preserve current routes and English/Hindi behavior unless a tested redirect/compatibility plan exists.
- Do not delete or rename migrations, reset production data, expose private evidence or add a second source of truth.
- Do not enable payment gateway, unsupported business modes or machinery commerce.
- Do not fabricate suppliers, prices, stock, ratings, certificates, factory photos or analytics.

## 8. Audit limitations and next evidence

This audit uses repository README, delivery-status, architecture, transformation audit, route matrix, PR metadata, GitHub Actions run records and Vercel deployment metadata. It is a repository/control-plane audit, not a full source-code security review.

Still required before production acceptance:
- Run route inventory against the exact checkout and manually verify each route's source, role, RPC/table and error/loading state.
- Inspect current migration directory and reconcile with hosted Supabase migration history.
- Execute authenticated E2E on isolated staging identities.
- Verify live browser screenshots and real mobile devices.
- Measure real-user Web Vitals and API p95.
- Verify email delivery, OAuth, storage policies, backups and restoration.

Do not infer that an unverified item is absent; classify it as pending evidence until checked.
