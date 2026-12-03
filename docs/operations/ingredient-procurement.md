# Ingredient procurement

The English and Hindi ingredient pages search eligible listing names, descriptions and supplier names with case-insensitive literal matching. Public results are ordered by newest listing and ID, with 20 per page. Only published listings with eligible supplier evidence appear. Search operates on the text actually supplied by the business.

A buyer owner or profile manager opens a request from a listing, selects their organisation, and enters quantity in kilograms, delivery city, date and specifications. The listing's minimum quantity and eligibility are enforced at submission. The buyer can include up to four alternatives from distinct eligible suppliers with the same normalized listing name. Each receives the same specifications, with its own private request. The name match helps buyers find options. It does not imply specifications are identical. All supplier MOQ and eligibility checks must pass or the entire submission is rolled back. The same submitted request key and payload are safe to retry.

A supplier owner or manager can record quote revisions while the request is open. The database calculates the landed amount as rounded item subtotal plus freight and tax, using exact decimal arithmetic. The buyer owner can close the request or accept the latest unexpired quote while the supplier remains eligible. The buyer can compare the latest quote from each selected supplier. Suppliers see only their own request and revisions. Dates are evaluated in Asia/Kolkata.

Selecting a quote creates one purchase order atomically with acceptance and closes other open requests in the same group. The order keeps a snapshot of the selected revision, commercial amounts, parties and delivery terms. Only the buyer and winning supplier can see the order. Eligible legacy accepted quotes can be converted by their buyer owner while the quote remains valid. Suppliers can reserve or release batch stock against the order. The order workspace separates stock reservation, bank reconciliation, dispatch and receipt. The workspace lists the most recent 50 requests. Signed-in browser verification requires configured buyer and supplier accounts.

Run `supabase/tests/ingredient_procurement.sql` against the migrated database to verify search, minimum quantity, tenant privacy, decimal totals and revision acceptance. The synthetic data is rolled back.

Run `supabase/tests/multi_supplier_orders.sql` to verify grouped requests, retry behavior, supplier isolation, winner selection and the purchase order snapshot.

## Samples and batch reservation

A buyer owner may request a sample on an open supplier RFQ. The supplier records dispatch with a batch reference. The buyer owner then approves or rejects the sample with a note. If requested, the sample must be approved before issuing that supplier's purchase order. RFQs with no sample request retain their existing flow. This covers one sample per supplier request. Paid variants, lab integrations and replacing a rejected sample on the same request are pending.

Supplier owners and profile managers record batches against a listing. New stock starts on hold. An owner assigns a verified member as a quality reviewer. The assigned reviewer records an inspection or test report reference and decision note before the lot can be reserved. Reserve only uses available lots that are valid through the order's delivery date. It allocates earliest-expiring eligible stock first, and the transaction rolls back if the full quantity cannot be allocated. Supplier staff can release a reservation. The buyer and selected supplier can see the allocated batch references; full lot inventory is supplier-scoped.

Placing the lot back on hold withdraws its current release and retains the reviewer, timestamps and decision notes. Making it available again requires a fresh release record. The database rechecks lot eligibility at dispatch. A later lot hold does not erase existing reservations. The supplier can release the reservation and reserve replacement lots. Dispatch blocks while any allocated lot is on hold or fails the shipment date checks.

Run `supabase/tests/samples_and_stock.sql` to verify sample gating, earliest-expiry selection, insufficient stock rollback, retry behavior and participant privacy.

## Bank reconciliation and dispatch

The buyer owner enters a delivery address and a bank transfer reference after paying the supplier directly. The reference enters a pending state. The supplier owner reconciles it against the bank ledger and confirms the exact credited order total or rejects the report with a note. The reviewer cannot belong to the buying organisation. A confirmed transfer reference cannot be reused for another order with that supplier. Bank details and transfer initiation are handled outside the application.

The supplier records one dispatch with an actual carrier and shipment reference. The transaction requires a reconciled bank credit, an active reservation covering the full order quantity, an eligible supplier, and batches that are available and valid through the later of the current date or the requested delivery date. Once dispatched, the assigned batches remain linked to the shipment and cannot be released back to saleable stock. The buyer owner records receipt. Payment and shipping details remain private to the two organisations.

Run `supabase/tests/bank_reconciliation_dispatch.sql` after applying migrations. It checks pending and mismatched payments, duplicate bank references, a hold or expiry after reservation, dispatch retries, shipped inventory protection, receipt and tenant privacy.

## Production release evidence still required

- Run a signed-in staging scenario with separate buyer and supplier teams and actual operational reconciliation, dispatch and receipt procedures.
- Verify a contention test at the expected order volume, recovery from interrupted workflows, backup restoration, and alerts for stalled orders.
- Onboard qualified reviewers, validate evidence handling, and finish invoicing, credit notes, return logistics and dispute resolution for the launch operating model. If automated payment verification or carrier tracking is selected, verify the provider in sandbox and staging.

## Deployment policy

GitHub Actions runs checks without deploying. With Vercel project root set to `apps/web`, `apps/web/vercel.json` disables Git-triggered deployments on all branches, including previews and automatic production releases. Use an explicitly approved release process for a production deployment.

The purchase order includes [order cases and manual refund reconciliation](order-cases-and-refunds.md).
