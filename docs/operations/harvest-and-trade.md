# Harvest sourcing, trade enquiries and processing estimates

## Harvest availability

A farmer or FPO organisation owner or profile manager publishes a crop, grade, collection location, availability window, estimated kilograms and indicative INR/kg. The database requires the current approved farmer/FPO profile and valid supplier evidence. Closing the offer, expiry or loss of evidence eligibility removes it from search. Availability and pricing remain estimates. Enquiries do not earmark stock.

## Domestic and cross-border enquiries

A buyer owner or manager opens an enquiry against an eligible offer using a destination country or territory, city or port, need-by date, requested weight and requirements. India is classified as domestic. Other destinations are recorded as export enquiries. Supplier owners or managers can reply. Buyers can close the discussion. Offer, quantity, destination and participant access checks run in the database.

This workflow records a sourcing enquiry. Trade documentation, classification, destination rules, currency, freight and settlement are separate capabilities.

## Processing cost

The harvest page links to a Hindi and English processing calculator. It uses raw kilograms, saleable yield, raw unit price, processing and packaging costs, and expected sale price. The browser calculates estimated output, raw cost, total entered cost, cost per saleable kilogram, expected sales and contribution. The calculation uses scaled integer arithmetic to round monetary results to paise. Inputs are not stored or sent by the calculation when JavaScript is active. The estimate uses entered assumptions and does not include market research or sales forecasting.

Run `supabase/tests/harvest_and_trade_enquiries.sql` for the database lifecycle, permission and visibility checks. Run the Playwright sourcing test for public routing, authenticated workspace protection and the calculator.

## Domestic collection centres and pickups

Eligible farmer and FPO organisations can add collection centres from the sourcing workspace. An owner or profile manager can propose a pickup against an answered, open domestic enquiry using a centre that belongs to the supplier. The date must fall inside the offer window and on or before the buyer's requested date. The buyer accepts the proposal. Confirmations serialize on the supplier organisation lock and cannot exceed the offer's estimated capacity. Proposed pickups do not occupy capacity.

The supplier records gross and tare kilograms and the weighment reference on or after the scheduled date. Net kilograms are calculated in the database. The buyer accepts or rejects the receipt with a note. Either party can cancel before weighment, and cancelled proposals remain in history. An enquiry with an outstanding pickup must resolve the pickup before closing. Closing a centre prevents new proposals and confirmations and preserves already confirmed records. Each pickup shows the centre address snapshot to the two participants; the centre directory is supplier-private.

This workflow records domestic collection and buyer receipt. It does not move warehouse stock, approve inventory for sale, collect payment or book a carrier. Later workflows cover buyer-side intake, returns, temperature monitoring and cross-border freight. Run `supabase/tests/fpo_collection_pickups.sql` to verify the lifecycle, capacity, weight, closure and permissions.
