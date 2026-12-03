# Harvest sourcing, trade enquiries and processing estimates

## Harvest availability

A farmer or FPO organisation owner or profile manager publishes a crop, grade, collection location, availability window, estimated kilograms and indicative INR/kg. The database requires the current approved farmer/FPO profile and valid supplier evidence. Closing the offer, expiry or loss of evidence eligibility removes it from search. Availability and pricing remain estimates. Enquiries do not earmark stock.

## Domestic and cross-border enquiries

A buyer owner or manager opens an enquiry against an eligible offer using a destination country or territory, city or port, need-by date, requested weight and requirements. India is classified as domestic. Other destinations are recorded as export enquiries. Supplier owners or managers can reply. Buyers can close the discussion. Offer, quantity, destination and participant access checks run in the database.

This workflow records a sourcing enquiry. Trade documentation, classification, destination rules, currency, freight and settlement are separate capabilities.

## Processing cost

The harvest page links to a Hindi and English processing calculator. It uses raw kilograms, saleable yield, raw unit price, processing and packaging costs, and expected sale price. The browser calculates estimated output, raw cost, total entered cost, cost per saleable kilogram, expected sales and contribution. The calculation uses scaled integer arithmetic to round monetary results to paise. Inputs are not stored or sent by the calculation when JavaScript is active. The estimate uses entered assumptions and does not include market research or sales forecasting.

Run `supabase/tests/harvest_and_trade_enquiries.sql` for the database lifecycle, permission and visibility checks. Run the Playwright sourcing test for public routing, authenticated workspace protection and the calculator.
