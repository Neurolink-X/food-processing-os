# Delivery status

| Scope | Priority | Implementation | Backend | Database | Tests | Verified functionality | Known defects | Pending dependencies | Production readiness |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Repository layout | Phase 0 | Complete | N/A | N/A | Directory structure only | Source, domain, Supabase, test and documentation paths tracked in Git | None identified in directory structure | None | Directory scaffold |
| Web bootstrap | Phase 0 | Verified complete | Liveness route | N/A | Lint, types, build, desktop and mobile browser smoke tests | Localized routing and liveness | None observed in verified scope | None | Foundation only |
| Identity and organisations | Phase 0 | Partially implemented | Email/password flows, SSR sessions, organisation creation | Migration applied to Food Processing OS and RLS verified | SQL role/isolation checks and browser route guards | Owner assignment, audited creation, tenant isolation | Delivery of confirmation and recovery email unverified | Deployment origin and email-provider verification, granular permissions and MFA | Pending |
| Team invitations | Phase 0 | Partially implemented | In-app issue, revoke, accept and audit | Migration applied to Food Processing OS | Hosted SQL invitation lifecycle assertions | Owner/invitee access, expiry, revocation and one membership grant | End-to-end browser check with live accounts pending | Configured auth deployment, provider email notification pending | Pending |
| Business onboarding and review | Phase 0 | Partially implemented | Team permissions, profile revisions and internal review | Migration applied | Hosted SQL lifecycle and route guards | Tenant access, profile edit rules, review and audit | Signed-in browser flow pending | Designated reviewer, regulatory evidence collection and checks | Pending |
| Supplier evidence and first catalog | Phase 1 | Partially implemented | Evidence review and owner-controlled publication | Migration applied | Hosted SQL eligibility lifecycle and browser smoke tests | Private evidence, expiry/revocation gating and localized catalog routing | Signed-in browser flow pending | Reviewer assignment, document storage, category policy, search and deployment | Pending |
| Ingredient search and targeted RFQs | Phase 1 | Partially implemented | Search, RFQ, quote revisions and acceptance | Migration applied | Hosted SQL lifecycle and browser smoke tests | Eligible search, minimum quantity, quote privacy, decimal totals and latest revision acceptance | Signed-in browser flow pending | Signed-in end-to-end verification and deployment | Pending |
| Multi-supplier RFQ and purchase order | Phase 1 | Partially implemented | Same-name supplier matching, comparison and one purchase order per RFQ group | Migration applied | Hosted SQL lifecycle assertions and browser smoke tests | Fan-out, tenant isolation, quote revision checks and retry safety | Signed-in browser flow pending | Master catalog, samples, stock reservation, checkout and fulfilment | Pending |
| Samples and batch stock reservation | Phase 1 | Partially implemented | Optional sample gate, batch lots and FEFO reservation/release | Migration applied | Hosted SQL lifecycle plus browser smoke tests | Sample approval gate, scoped batches, all-or-nothing allocation and retry safety | Signed-in browser and concurrent load testing pending | Paid samples, qualified reviewer onboarding and inventory operations at scale | Pending |
| Bank reconciliation and dispatch | Phase 1 | Partially implemented | Direct bank transfer reporting, supplier reconciliation, batch recheck, shipment and receipt | Migration applied | Hosted SQL lifecycle and browser smoke tests | Payment and lot gates, retry safety, stock consumption and tenant isolation | Signed-in browser workflow not verified | Reconciliation operations, qualified reviewer onboarding, invoicing, fulfilment exceptions and deployment | Pending |
| Evidence-based batch release | Phase 1 | Partially implemented | Quality reviewer assignment, evidence-linked release and withdrawal on hold | Migration applied | Hosted SQL authorization, stock and dispatch regression suites | Availability bypass blocked, reviewer scope enforced and withdrawal history retained | Signed-in staging verification pending | Onboarding qualified reviewers and validating actual inspection/lab records | Pending |
| Order recall notices | Phase 1–3 | Partially implemented | Supplier recall impact and private in-app notices | Migration applied | Hosted traceability lifecycle | Buyer visibility limited to affected orders and batches | Signed-in workflow pending | Notification delivery, acknowledgement and resolution | Pending |
| Order issues and manual refunds | Phase 1 | Partially implemented | Tenant-scoped case decisions, exact INR refunds and receipt disputes | Migration applied | Hosted refund lifecycle and browser smoke tests | Refund limits, duplicate bank references, retry and participant permissions | Signed-in staging pending | Dispute resolution, returns, invoicing and credit notes | Pending |
| B2B procurement and essential quality | Phase 1 | Pending | Pending | Pending | Pending | Pending | Pending first test run | Foundation, supplier evidence and commercial model | Pending |
| Manufacturing and quality | Phase 2 | Partially implemented | Traceable single-output processing, lot consumption and multi-generation recall | Migration applied | Hosted traceability lifecycle | Genealogy, release gate and batch quarantine verified | Signed-in workflow pending | Contract manufacturing, private label, planning, laboratory and packaging workflows | Pending |
| Farm and supply chain | Phase 3 | Partially implemented | Farm intake, FPO harvest offers, private sourcing enquiries and domestic collection/weighment | Migration applied | Hosted sourcing, collection and traceability lifecycle | Intake, offer eligibility, pickup capacity, weighment and shipment trace | Signed-in staging pending | Independent farmer/FPO field onboarding, buyer-side intake, multi-warehouse logistics and cold chain | Pending |
| Buyer warehouse receiving | Phase 3 | Partially implemented | Localized warehouse management and accepted pickup receiving | Migration applied to Food Processing OS, RLS and receipt/lot RPCs | Hosted rollback SQL suite passed; signed-in browser pending | Net weight, held lot, duplicate prevention and supplier isolation | Unlinked receipts can be linked to a held lot; intact held-batch moves and count observations supported; no quantity adjustment; exact crop name match | Quality staffing, master material IDs, individual farm origin evidence, transfer/cycle counting and signed-in staging | Pending |
| Intelligence and product development | Phase 4 | Partially implemented | Processing yield, entered costs and contribution estimates | N/A for calculator | Desktop and mobile browser tests | Exact calculation with user-entered assumptions | Live data workflows pending | Research ingestion, forecasts, innovation studio and role-based AI | Pending |
| International trade | Phase 5 | Partially implemented | Cross-border harvest enquiries and private supplier replies | Migration applied | Hosted sourcing lifecycle and browser smoke tests | ISO destination validation and scoped enquiry lifecycle | Signed-in staging pending | Classification, multi-currency quotes, export documents, freight and destination compliance | Pending |
| Enterprise optimization | Phase 6 | Pending | Pending | Pending | Pending | Pending | Pending first test run | Operational usage and recovery testing | Pending |

Use these workflow states during implementation: verified complete, implemented but unverified, partially implemented, pending and blocked. Record concrete evidence before marking an application workflow verified complete.

### Warehouse continuation
Added late linking of a whole receipt to an owned matching ingredient listing, original receipt replay preservation, whole held-batch completed transfer with private movement history and location guards. No second stock balance. This deliberately does not support split quantities, adjustments, damaged stock disposal, transfer-in-transit or closure of original receipt warehouses. Hosted rollback regression passed for late linking, transfers and count controls; authenticated browser verification required before release. Individual farm origin still requires actual evidence.

### Whole-batch count controls
Added append-only count observations with measured weight and note. Unresolved discrepancy blocks late linking, relocation and quality release; a genuine matching recount permits the existing workflow. Stock balance is never rewritten. General cycle counts after allocation, actual shortages requiring inventory adjustment, damaged-stock disposal, split receipts, and signed-in staging remain pending.

### Business planning calculators (requirement 26)
Added six local, bilingual calculators: drying mass balance, landed cost, contribution/break-even, monthly capacity, simple cash payback and operating working capital. Exact decimal inputs, integer arithmetic, invalid input guards and stale-result clearing. Added calculation and browser regression tests; CI must verify. No external rates, guaranteed profit or database writes. Remaining: full calculator suite, saved comparative scenarios, verified source data, and authenticated production verification.

### Buyer recall acknowledgement (requirements 16, 17, 39)
Hosted migration applied to Food Processing OS. Buyer owner/manager can acknowledge an affected order notice once; exact retries return the original time, supplier sees the acknowledgement, and recall hold stays in place. Bilingual UI and SQL regression added. Signed-in browser, outbound recall delivery, recall remediation and resolution still pending. Hosted rollback traceability regression passed, including buyer-only acknowledgement, exact retries, changed-note rejection, unaffected-order rejection, tenant isolation and persistent recall hold. CI and signed-in browser verification remain release gates.

### Calculator expansion and regression repair (requirement 26)
Added raw requirement, packaging, labour/energy, channel pricing, export pricing and annual ROI; three explicit comparison scenarios in page memory. Fixed original calculator stale result and scoped its desktop/mobile regression to the correct main region after duplicate field labels caused CI failure. Corrected landed-cost intermediate rounding. CI passed lint, typecheck, build and all 46 desktop/mobile tests on commit 61d4ef119621622ff9211d2ff37a3c3328fed223. Scenario persistence, live source integrations and independent commercial validation remain pending.

### Warehouse pending list and pricing rounding
Separate receipt existence lookup from capped history; suppress pending results if the existence check fails; disclose list bounds. Channel pricing now rounds each stage up before calculating the next stage, preserving minimum gross margins on actual billed amounts. Added rounding regression. Latest combined CI and authenticated warehouse UI remain verification gates.

### Canonical ingredient catalogue (P0, requirements 4, 7, 8)
Reviewer-created bilingual categories and identities, owner-only exact-name linking, public discovery and eligible offer comparison by price. Existing offers and RFQs preserved. Hosted migration applied; hosted rollback regression passed. Regulatory classification, typed attributes, variants, price tiers, checkout/invoicing and signed-in browser verification remain pending. Latest CI not yet verified.

### Canonical RFQ matching
Linked offers now match by immutable master ingredient ID across English and Hindi names. Legacy matching remains for two unlinked offers only. Atomic fan-out, existing group retries and supplier isolation are preserved. Hosted regression not verified.

### Contract manufacturing and private-label RFQ (requirements 13–14)
Eligible manufacturer directory, bilingual targeted requests, packaging/branding requirements, immutable quote revisions with database-computed cost totals, buyer-owner selection and closure, independent-party permission checks and RLS. Hosted migration applied. This is a commercial-intent workflow, not a manufacturing agreement, payment, formula repository, capacity reservation or production release. Full private-label branding/label compliance, NDA, pilot testing, BOM, production scheduling and authenticated browser verification remain pending. Latest CI and lifecycle regression pending.

### Manufacturing material planning (BOM)
Selected manufacturer owners/managers can record internal versioned material plans using owned ingredient listings. Server validates weight, unique materials, output balance and decimal costs; records are not visible to unrelated tenants or ordinary buyer members. No stock reservation, actual material consumption or safety approval is implied. Hosted migration applied. CI and full signed-in lifecycle not yet verified. Previous manufacturing request commit 19cbcbfd6ec57684b3f753a5cf75f0fa711110ae passed CI.

### Platform business mode (P0 requirements 03, 30, 34)
All twelve modes registered; eight currently backed by existing commercial entry capabilities. B2C, D2C, packaging and machinery cannot be activated until their workflows exist. Distinct platform-admin allowlist (no automatic administrator grants), revision-checked global updates, immutable audit history, localized admin form and public header filtering. Database triggers enforce new ingredient RFQ, domestic/export harvest enquiry and contract/private-label request inserts. Existing transactions, records and account workflows remain accessible. Default multipurpose unchanged. Direct public discovery remains read-only; broader onboarding, search and checkout behavior remains pending. Hosted migration applied; tests and signed-in verification are separate release gates.

### Laboratory and packaging service procurement (18–19)
Provider scope and evidence submission, independent review, eligible discovery, targeted requests, immutable quotation, buyer acceptance, provider intake reference, report/dispatch reference, and buyer acknowledgement. New requests obey active mode and reviewed profile revision; existing commitments remain visible. Packaging becomes the ninth operational mode. Hosted migrations applied. Actual accreditation verification, secure evidence files, sample custody detail, lab result data/quality release, packaging variants/artwork, payment and exception/refund workflows remain pending. CI and authenticated lifecycle not yet verified.

### Manufacturing agreement and scheduled actual run (P0 13–17)
Buyer owner records external reviewed agreement reference/terms; independent manufacturer owner confirms exact revision. Selected manufacturer schedules one whole-output run against a pinned BOM version and an owned output listing matching project product. Actual run validates material quantities against the BOM, checks expiry, invokes the existing atomic traceable lot consumption engine, and creates held output. Exact retries return the same output lot. UI is bilingual; schedule and internal stock detail remain maker-only. Hosted migration applied. No e-signature, stock reservation, multi-run allocation, rescheduling, cancellation, capacity guarantee or quality release is implied. Latest CI and authenticated workflow verification remain pending.

### Mode and manufacturing execution regression
Hosted transaction-rollback lifecycle passed: role-scoped switch, blocked new request, agreement confirmation, pinned BOM, exact input validation, atomic stock consumption and held output, replay and tenant isolation.

### External invoice recording (P0 09, 27, 31)
Supplier owner can register an actual externally issued tax/commercial invoice against a PO. Amounts come from the immutable order and entered tax components must sum exactly to order tax. Seller/buyer GSTIN structural checks, HSN, billing addresses, place of supply, reference and fiscal-year duplicate prevention; buyer receipt acknowledgement, tenant isolation and exact retry protection. This is a reference/amount-matching workflow, not GST registration validation, tax rate determination, statutory issuance/e-invoicing, credit-note correction or multi-seller checkout. Hosted migration applied; latest tests pending.

### Invoice regression
Hosted rollback fixture passed PO-linked exact amount and tax validation, duplicate retry, buyer-only acknowledgement and outsider isolation in addition to the manufacturing/mode lifecycle.

### Phase 5 structured export quote and document references (22, 27, 31)
Versioned cross-border harvest quotations in INR/USD/EUR/GBP/AED, decimal amount calculation, proposed HS and named Incoterms place, current buyer-owner selection, supplier reference records and tenant isolation. Hosted migration applied; localized workspace integrated. Selection closes the enquiry but does not reserve inventory, issue a contract, certify documents, clear customs or settle payments. Actual export readiness verification, secure document uploads, exchange rates, destination duties, freight and shipment milestones remain pending. Latest CI and lifecycle test result to be checked.

Hosted cross-border quotation regression passed (revision replay, decimal total, stale quote rejection, unrelated supplier isolation, selected quote and document replay).

### Phase 6 owner audit history (30, 34, 43)
Added owner-only localized audit workspace, UTC date/event filters, bounded pagination, verified-user RLS and composite index. No direct audit writes allowed. Hosted migration applied; CI and actual signed-in owner/member browser tests pending.

### Phase 7 release verification (additional working label, original phases unchanged)
Added reusable structural DB exposure gate and release evidence checklist. Hosted structural gate passed. This is not a production clearance: authenticated browser journeys, external compliance, restore/load and production release remain pending.

### Export review and manual reconciliation (22,27,31)
Independent reviewer allowlist, versioned evidence decisions and withdrawal, external payment reporting in selected quote currency, serialized overpayment protection, supplier-owner matching and tenant isolation. Localized forms and review history. No reviewer was provisioned. Actual bank integration, refunds, FX settlement, secure uploads, official verification and authenticated browser verification remain pending. Audit dashboard TypeScript narrowing fixed; exact fix CI passed.

### Export settlement balance and review completeness
Added localized selected-quote, manually matched, reported and remaining balance display, conservative cent arithmetic, input maximum and fail-closed behavior on capped payment/quote data or unsafe numeric precision. Suppresses independent review decisions when the fetched history is incomplete. The database remains authoritative; no bank integration or FX settlement implied. CI and signed-in verification pending.

### Export settlement lint compatibility
The previous CI failed in jsx-ast-utils while evaluating BigInt arithmetic inside JSX attributes. Precompute the positive balance and exact decimal input maximum outside JSX, retaining the same integer-cent calculation and database guards. No lint rule disabled. New CI, signed-in settlement and production verification remain pending until independently confirmed.

### Processing unit economics and volumetric freight (21, 26)
Added bilingual processing batch cost, cost per saleable kg, target gross-margin selling price, carton volume, volumetric and chargeable weights, and freight cost estimates. Exact integer arithmetic uses unrounded yield and conservative chargeable weight and quote rounding. Carrier divisor and price are entered by the user; no live rates or bookings implied. Added regression cases; CI remains unverified. No backend or database change. Actual logistics booking and settlement remain pending.

### Private-label front-panel concept editor (P0 14, 19)
Added lightweight bilingual browser-only design studio with three pack silhouettes, three colour palettes, editable brand/product/description/net-quantity text, live SVG preview, reset and local draft SVG export. The manufacturer directory links to it when private-label mode is enabled. The direct page is an informational planning tool, not a commercial transaction. User text is rendered as text, not HTML; no uploads, persistent storage, or network submissions. Permanent concept-only watermark and review disclaimer. Added browser tests for editing, escaping, export and reset; CI not yet verified. Project-linked versioning, back-panel declarations, artwork upload, die-lines, regulatory verification, manufacturer approval and print-ready output remain pending.

### Phase 4 private research and innovation (PR 4, requirements 23–25)
Integrated previously applied research migration, source evidence, observation date/geography/period, methodology/limitations, tenant-private experimental concepts and append-only revisions, bilingual workspace and account navigation. Hosted rollback regression passed. Evidence is manually recorded, not independently validated. Automated source ingestion, AI retrieval, lab/nutrition validation and authenticated E2E remain pending.

### PR 4 Phase 2 private-label packaging drafts (14,19)
Project-linked bilingual brand/weight/material/ingredient/allergen/nutrition/label content drafts with text preview, immutable revisions, independent manufacturer feedback and participant RLS. This does not certify legal labels, print artwork, trademarks, nutritional claims or production release. Hosted rollback manufacturing and label regression passed. Fixed export settlement JSX lint crash without changing cent arithmetic. Latest CI remains to be checked.

### PR 4 Phase 1 atomic negotiated quote checkout (09,10,27)
Buyer-owner selects up to ten independently negotiated quotes, one per comparison group. Exact total check and idempotent atomic purchase-order creation; supplier sees only own orders. Bilingual checkout selection and history. Supplier-controlled stock reservation, invoices and payment reconciliation remain separate; no automatic funds transfer, consumer cart, tax engine or checkout inventory guarantee. Hosted regression not verified. Latest CI pending.

### PR 4 Phase 3 shipment observations (21,39)
Manual append-only shipment milestones, exception and temperature observations with evidence references, supplier role enforcement, participant visibility and idempotent retries. No live GPS, carrier booking, automatic cold-chain approval or external freight quotation. Hosted migration applied; regression and latest CI not verified.

### Project-linked front/back packaging review and artwork preview (14,19)
Improved saved project revision display with separate front and back declarations and local PNG/JPEG artwork preview for the current buyer draft. Size and file signature checked; malformed images rejected by browser; object URLs released. No storage upload or server-side artwork persistence: actual confidential artwork sharing, print layout and independent regulatory approval remain separate pending workflows. Added file validation regression; CI and signed-in UI verification pending.

### PR 5 Phase 5 international freight (21,22)
Versioned external carrier booking reference, mode and route, planned dates, evidence-backed reported shipment events and chronological/terminal state checks. Bilingual participant workspace. No live carrier API, customs clearance, or physical freight booking. Hosted schema applied; regression and current CI pending.

### PR 5 international freight and analytics regression (21,22,28,29)
Fixed existing rollback test SQL delimiters. Export freight sequence, replay and isolation regression passed. Added role-scoped period analytics aggregating exact order commitments, checkouts, manufacturing and shipment receipts, plus matched cross-border payment records by direction and original currency. No revenue, margin, live bank verification or currency conversion claims. Analytics regression unverified. Current CI pending.

Analytics invoker role guard fixed without granting access to privileged helper; hosted export, freight and analytics rollback regression passed.

### PR 5 Phase 6 fee and subscription record management (38)
Admin-only immutable effective-dated fee terms and non-overlapping external subscription periods. Owner-scoped read access, bilingual workspace and retry guards. No automatic charging, commission calculation or deduction, invoice, payment collection, renewal or entitlement activation. Hosted rollback regression passed. Latest CI pending.

### PR 5 Phase 7–8 executable readiness checks (34,35,40)
Structural DB gate passed on hosted environment after fee and metrics migrations. Added opt-in isolated signed-in owner/outsider browser scenarios, bounded local concurrent HTTP smoke and recovery drill procedure. No authenticated staging run, measured restore, production load or monitoring/automatic recovery verification claimed. Current CI pending.

### PR 5 manual payment scope (27,38)
Gateway intentionally inactive. Domestic INR purchase orders can display an independently reviewed, order-specific UPI ID and payee name; no default/fake destination. Seller owner proposes, independent platform administrator records external verification, buyer sees approved destination only. Existing transfer report, exact-credit reconciliation and dispatch checks remain unchanged. No automatic payment confirmation, international UPI promise, bank API or settlement/deduction. External payee verification and signed-in UI execution remain pending.

### PR 5 agreed order commission accrual (38)
Admin assigns immutable effective order-date commission terms with external agreement reference; supplier owner explicitly accepts; exact goods-only commission accrues when existing bank transfer becomes confirmed. Hosted rollback regression passed. No automatic debit, deduction, refund correction or tax invoice. Latest CI pending.

### PR 5 manual renewal and premium CSV entitlement (38)
Existing owner renews same plan and previous duration at server-calculated effective price; independent admin confirms exact external credit and creates non-overlapping period. Duplicate confirmed references blocked. New enterprise CSV report requires active enterprise_analytics subscription in database, basic analytics unchanged. No automatic renewal, debit or platform UPI destination provisioned. Hosted rollback regression passed. Latest CI pending.

### PR 5 monitoring primitives (35,40)
Added separate dependency readiness endpoint, bounded/cached public RPC probe, health contract test and monitor check command with machine-readable results and nonzero unhealthy/slow exit status. Structural DB gate passed after UPI, commission and subscription migrations. Existing local load CI passed before latest changes. External scheduler/alerts, actual production recovery and restore drill remain pending.

### PR 6 enterprise workspaces, mobile and discovery (28–30, 35–37)
Added membership-checked organisation dashboard links for buyer/supplier/manufacturer, owner/manager month-to-date actual commerce RPC figures (commitments, not revenue), and allowlist-gated administration centre linking existing independently authorized workflows. No new roles, cross-tenant records or simulated figures. Existing workspaces retain their permission checks. Added route loading skeleton, touch feedback, standalone manifest, PNG icons, network indicator, network-only service worker with offline fallback, private metadata, robots, configured-origin bilingual sitemap and useful bilingual food-processing guide. No private data or transactions cached; offline catalog, durable drafts, push, QR scanning and background sync pending. Set NEXT_PUBLIC_SITE_URL to the verified HTTPS production origin before indexing. No live domain assumed. Full procurement approvals, granular admin CRUD, true revenue/settlement reporting, normalized schema expansion, actual device performance/CWV and authenticated staging remain open. Browser regression tests added; CI verification pending. No migration or deployment performed in this increment.
