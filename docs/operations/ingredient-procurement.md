# Ingredient procurement

The English and Hindi ingredient pages search eligible listing names, descriptions and supplier names with case-insensitive literal matching. Public results are ordered by newest listing and ID, with 20 per page. Only published listings with eligible supplier evidence appear. Search operates on the text actually supplied by the business.

A buyer owner or profile manager opens a request from a listing, selects their organisation, and enters quantity in kilograms, delivery city, date and specifications. The listing's minimum quantity and eligibility are enforced at submission. The request goes to the listing's supplier organisation. Only participating organisation members can view the request and quote history.

A supplier owner or manager can record quote revisions while the request is open. The database calculates the landed amount as rounded item subtotal plus freight and tax, using exact decimal arithmetic. The buyer owner can close the request or accept the latest unexpired quote while the supplier remains eligible. The accepted revision remains linked to the request. Dates are evaluated in Asia/Kolkata.

Each request currently targets one supplier. Comparison across suppliers, purchase order conversion, stock reservations and payments are separate workflows. Quote acceptance records a procurement decision in the application. The workspace lists the most recent 50 requests. Signed-in browser verification requires two configured test organisations.

Run `supabase/tests/ingredient_procurement.sql` against the migrated database to verify search, minimum quantity, tenant privacy, decimal totals and revision acceptance. The synthetic data is rolled back.
