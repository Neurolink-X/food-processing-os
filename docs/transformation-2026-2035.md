# Global Food Industry OS transformation — audit baseline, 2026-12-03

Scope: existing Food Processing OS repository, PR 18, master specification sections 1–33. This is a staged baseline, not a complete security audit or production certification. Route source inspection is limited to accessible known paths. The inventory script below enumerates the complete checkout for further individual review.

## Public reference research
Public pages and text only; no authenticated competitor screens inspected and no competitor content/assets copied.
| Reference | Public evidence | Application |
|---|---|---|
| [1-2-Taste India](https://www.12taste.com/in/) and [product example](https://www.12taste.com/in/product/allsweet-allulose-crystalline-powder/) | ingredient search, categories, packaging, RFQ, technical attributes and document access | catalogue, offer detail, RFQ |
| [Agrizy](https://www.agrizy.in/) | brief-to-launch, ideate/develop/scale | homepage, manufacturing and R&D |
| [Keychain](https://www.keychain.com/manufacturer) | public alternate reference: product/category/capability matching | manufacturer discovery; requested keychain.team URL inaccessible |
| [TraceGains](https://tracegains.com/) | supplier compliance, CAPA, specifications, formula management | services, evidence, research, quality |
| [Pacdora](https://www.pacdora.com/mockups) | packaging mockup and dieline categories | label studio; editor functionality not independently tested |
| [Odoo manufacturing](https://www.odoo.com/app/manufacturing-features) and [work centres](https://www.odoo.com/documentation/master/applications/inventory_and_mrp/manufacturing/advanced_configuration/using_work_centers.html) | work orders and scheduling | operations, capacity; requested app landing URLs inaccessible in direct retrieval |
| [Tridge](https://www.tridge.com/) and [Trade Hub](https://www.tridge.com/trade-hub) | product/country discovery, trade intelligence and company directory | sourcing, trade, research |
| [FoodAxis](https://foodaxis.in/marketplace) | ecosystem-wide category navigation | home, services and manufacturers |
| [IngrediaMart](https://ingrediamart.com/) | category navigation and product commerce | shop, catalogue |
| [Uprocure](https://uprocure.in/) | supplier search and compliance-led discovery | manufacturers, supplier evidence |
| [Ingredients Network](https://www.ingredientsnetwork.com/) | ingredient category hierarchy and supplier discovery | catalogue and research |
| [Aptean](https://www.aptean.com/en-US/solutions/erp/food-erp) | food-specific ERP, traceability, quality | stock, manufacturing, finance |

## Major route audit matrix
Paths relative to /[locale]. References are primary / secondary. Backend column describes observed code or README where marked; hosted schema and production role workflows are not independently verified. Public browser CI at preceding commit passed; exact current commit must be checked again. Responsive and test column: P = representative public browser coverage; G = guard/local DB coverage reported or present; A = authenticated end-to-end outstanding. None implies physical device or p75 CWV verification.

| Route | Role / purpose | Primary / secondary | Visual / functionality gap | Backend / database | Responsive / tests | Status |
|---|---|---|---|---|---|---|
| / | visitor / discovery | FoodAxis / Agrizy | hero and category discovery; live data now linked; real images missing | public mode and eligible catalogue RPCs | P | implemented unverified |
| /shop | consumer / fixed packs | IngrediaMart / 1-2-Taste | supplier product media, cart | direct_offer_directory; single-offer checkout | P/A | partial |
| /catalog | buyer / canonical discovery | 1-2-Taste / Ingredients Network | grid/list, advanced classification | master_catalog and master_catalog_offers | P/A | partial |
| /catalog/offer | buyer / technical details | 1-2-Taste / TraceGains | technical tables now added; COA, nutrition and true stock absent | public eligible offer and details RPCs | invalid identifier test; positive hosted data outstanding | implemented unverified |
| /ingredients | buyer / technical filters | 1-2-Taste / Ingredients Network | search by application and semantic discovery | filter_ingredient_offers, public_catalog_facets | P/A | partial |
| /manufacturers | buyer / directory | Keychain / Uprocure | bounded name/location search added; factory profile and capacity matching missing | manufacturer_directory | P/A | partial |
| /harvest | buyer/FPO / sourcing | Tridge / FoodAxis | richer crop discovery and forecast | discover_harvest | P/A | partial |
| /services | buyer / labs and packaging | FoodAxis / TraceGains | scope-specific providers, actual evidence detail | industry_service_directory | P/A | partial |
| /label-studio | founder / artwork concept | Pacdora / Agrizy | complete 2D/3D editor, verified dielines, approval and export gaps | local editor; project draft workflow separate | P/A | partial |
| /learn, /processing-cost | visitor / education and estimates | Ingredients Network / Agrizy | source-linked guidance and scenario persistence | local calculators; no fabricated rates | P | partial |
| /account | verified user / organisation onboarding | Odoo / Aptean | group operations, account state | identity client and membership tables | G/A | partial |
| /account/dashboard/:org | member / metrics | Odoo / Aptean | role-specific task queues | real organisation metrics | G/A | partial |
| /account/direct | consumer / direct order | IngrediaMart / 1-2-Taste | multi-product cart absent | direct_offer_detail, memberships | G/A | partial |
| /account/rfqs | buyer/supplier / transaction lifecycle | 1-2-Taste / Odoo | monolithic page; quote, shipment and case workflow separation | RFQ, quotes, samples, orders, reservations, bank reports, shipment, cases | G/A | partial |
| /account/checkout | buyer owner / negotiated checkout | 1-2-Taste / Odoo | multi-cart and partial funding gaps | ingredient_checkouts, quotes and memberships | G/A | partial |
| /account/procurement/:org | buyer manager / approvals | Odoo / 1-2-Taste | scheduling activation and exceptions | README: budgets and recurring RFQ worker | G/A | partial |
| /account/supplier/:org | supplier / listing | Ingredients Network / Uprocure | genuine photos and documents | listing/evidence forms | G/A | partial |
| /account/supplier/:org/stock | supplier/reviewer / stock | Aptean / TraceGains | warehouse and expiry control | lots, reviewers, roster | G/A | partial |
| /account/supplier/:org/stock/trace | supplier / genealogy | Aptean / TraceGains | GS1 interoperability and public passport | README: traceability and recalls | G/A | partial |
| /account/manufacturing | buyer/manufacturer / project | Agrizy / Odoo | connected project timeline, R&D integration and production steps | projects, quotes, BOM, agreements, schedules, machine bookings, draft/review tables | G/A | partial |
| /account/services | buyer/provider / quality | TraceGains / FoodAxis | inspection and compliance evidence UI | service offers and requests; review RPC | G/A | partial |
| /account/sourcing | FPO/buyer/exporter / trade | Tridge / Agrizy | multi-country rules, multi-currency and customs | harvest, collection, export quotes, docs, freight and payment records | G/A | partial |
| /account/warehouses | operator / receiving | Aptean / Odoo | split transfer, cold-chain and count workflows | warehouses, receipts, movements, counts | G/A | partial |
| /account/finance/:org | owner/manager / reconciliation | Odoo / Aptean | accounting, financial statements and settlement coverage | organisation_finance_statement, cases, credit notes | G/A | partial |
| /account/billing | owner/admin / fees and subscriptions | Odoo / Aptean | automated payment disabled, wider commercial enforcement | fee versions, commission settlements, subscription renewals | G/A | partial |
| /account/research | owner/manager / evidence and innovation | Tridge / TraceGains | no automated evidence ingestion or formulation editor | research_evidence, innovation_projects, innovation_versions | G/A | partial |
| /account/control | platform admin / scoped operations | Odoo / TraceGains | wider operational dashboards, content/AI controls | platform_access, overview, directory and permission RPCs | G/A | partial |
| /account/disputes, /account/notifications | reviewer/member / cases and inbox | TraceGains / Odoo | support, notification delivery | README: independent dispute review and inbox | G/A | partial |
| /api/health | operator / liveness | Odoo / Aptean | not a dependency health check | process health only | local HTTP | implemented unverified |

## Sequence and acceptance gates
1. P0: catalogue and manufacturer discovery, technical details, legitimate imagery, full RFQ/checkout flow, project stages, quality and admin. Current iteration adds public catalogue views and bounded manufacturer search without schema or payment changes. Product detail uses only currently eligible public page rows and existing details RPC; stale or invalid links fail closed, no confidential docs exposed.
2. P0: finish vertical workflows using real data, signed-in tests and approved migrations; split giant RFQ/workspace routes by transaction stage without changing access logic.
3. P1: product R&D, source-governed market research, traceability and exports. P2 only after P0/P1 gates: AI agents, IoT, white label, sustainability and forecasting.
4. For every major route capture real browser screenshots (360/390/768/1024/1440/1920); run role-specific tests, keyboard/contrast checks and verify actual writes/readbacks. Use real p75 telemetry when sufficient samples exist. Do not treat isolated CI, generated pictures or synthetic records as production verification.
5. Maintain existing manual UPI/bank workflow; no gateway activation. Existing business mode controls, tenant boundaries and database records must be preserved.
6. Asset files still need actual binary integration, with generated editorial scenes explicitly distinguished from verified supplier/factory images. No merge or deployment until verification of exact commit.

## UI priority audit continuation
- Previous commit verification: lint/type/build and database regression (including concurrency and synthetic restore) passed; 6 browser tests failed because two search boxes competed on catalogue pages. New design removes redundant global search from routes with local search and removes duplicate homepage search.
- Navigation is now grouped by customer intent; links remain mode-aware and menu can be dismissed using Escape. No fake cart, payments or supplier counts.
- Advanced ingredient page separates persistent filters from supplier results on wide screens; mobile stacks them. Existing search RPC and query inputs are retained.
- The public concept studio uses separate content, canvas and properties panels with bounded in-memory undo/redo. It remains a conceptual front-panel SVG, not production artwork or a saved project.
- Responsive test suite covers six requested widths, including label studio, and captures real browser screenshots as test attachments. Screenshot inspection, accessibility audit and authenticated workflows remain required.
- Static inventory includes route/component/migration/test counts and is emitted by a CI browser-suite test. This is not a substitute for individually auditing every route or security review.
