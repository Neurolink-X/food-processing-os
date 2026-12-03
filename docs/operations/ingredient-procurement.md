# Ingredient procurement

The English and Hindi ingredient pages search eligible listing names, descriptions and supplier names with case-insensitive literal matching. Public results are ordered by newest listing and ID, with 20 per page. Only published listings with eligible supplier evidence appear. Search operates on the text actually supplied by the business.

A buyer owner or profile manager opens a request from a listing, selects their organisation, and enters quantity in kilograms, delivery city, date and specifications. The listing's minimum quantity and eligibility are enforced at submission. The buyer can include up to four alternatives from distinct eligible suppliers with the same normalized listing name. Each receives the same specifications, with its own private request. The name match helps buyers find options. It does not imply specifications are identical. All supplier MOQ and eligibility checks must pass or the entire submission is rolled back. The same submitted request key and payload are safe to retry.

A supplier owner or manager can record quote revisions while the request is open. The database calculates the landed amount as rounded item subtotal plus freight and tax, using exact decimal arithmetic. The buyer owner can close the request or accept the latest unexpired quote while the supplier remains eligible. The buyer can compare the latest quote from each selected supplier. Suppliers see only their own request and revisions. Dates are evaluated in Asia/Kolkata.

Selecting a quote creates one purchase order atomically with acceptance and closes other open requests in the same group. The order keeps a snapshot of the selected revision, commercial amounts, parties and delivery terms. Only the buyer and winning supplier can see the order. Eligible legacy accepted quotes can be converted by their buyer owner while the quote remains valid. Stock reservation, fulfilment and payments belong to later workflows. The workspace lists the most recent 50 requests. Signed-in browser verification requires configured buyer and supplier accounts.

Run `supabase/tests/ingredient_procurement.sql` against the migrated database to verify search, minimum quantity, tenant privacy, decimal totals and revision acceptance. The synthetic data is rolled back.

Run `supabase/tests/multi_supplier_orders.sql` to verify grouped requests, retry behavior, supplier isolation, winner selection and the purchase order snapshot.
