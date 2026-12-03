# FoodZeno supplier discovery and buyer guides

## What is new

- The public supplier finder accepts a category and search term and displays results without redirecting the buyer away from the search.
- Registered offers are retrieved from existing public RPCs. These results are separate from research-based public business references.
- Ingredient and crop search use the existing server-side filters; manufacturer and service directories use bilingual matching on fields that the directory actually publishes.
- For manufacturer records, product capabilities are not assumed when the database publishes only the name and location.
- Private-label intent and the selected manufacturer are retained through the login return target. Only explicit, same-locale, UUID-based commercial return targets are accepted.
- Public business profiles include official sources, review date, scope and relevant due-diligence questions.
- Public business references are not inserted into seller accounts, supplier inventory, orders or quotation tables.
- The buyer can prepare a non-confidential requirements message and copy it; this is local UI functionality, not an automatic request submission.
- Ten bilingual guides include step-by-step actions and a session-only readiness checklist.
- Technical breadcrumb labels were removed from the public directory and supplier finder.

## Source review

Public business records are in `apps/web/src/lib/discovery-businesses.ts`. On 2026-12-03, public company pages and IndiaMART were reviewed for the stated product/service scope. Location is only as specific as the available evidence. Official pages and selected contact pages are linked, not scraped into active seller records.

The following references are included:

| Sector | Business | Public source |
|---|---|---|
| Ingredients | Aarkay Food Products | https://www.aarkayfoods.in/ |
| Ingredients | Synthite | https://synthite.com/ingredient-solutions/food-and-beverages/ |
| Ingredients | VKL Seasoning | https://www.vklspices.com/our-company/ |
| Manufacturing | Hindustan Foods | https://www.hindustanfoodslimited.com/services.php |
| Manufacturing | Rochiram Foods | https://www.rochiramfoods.com/ |
| Manufacturing | Shri Foods | https://www.shrifoodsindia.com/ |
| Private label | Clarion Foods | https://clarionfoods.in/ |
| Private label | Unispec Foods | https://unispecfoods.com/ |
| Private label | Wiola Foods | https://www.wiolafoods.com/ |
| Private label | Bharat Namkeens | https://www.bharatnamkeens.com/ |
| Packaging | UFlex | https://www.uflexltd.com/packaging.php |
| Packaging | Huhtamaki India | https://www.huhtamaki.com/en-in/flexible-packaging/ |
| Testing | Eurofins India | https://www.eurofins.com/en-in/food-testing/ |
| Testing | SGS India | https://www.sgs.com/en-in/service-groups/food-testing |
| Agriculture | Ninjacart | https://www.ninjacart.in/ |
| Agriculture | DeHaat | https://dehaat.in/ |
| Agriculture | AgriBazaar | https://www.agribazaar.com/ |
| Food wholesale | udaan | https://udaan.com/ |
| Food wholesale | METRO India | https://www.metro.co.in/ |

IndiaMART and Google are research inputs only. Customer-facing marketplace/search-engine links are removed. Public businesses remain searchable within FoodZeno. Published business contact channels and official company websites are presented where supported by the source. No automatic external feed is implied. Official verification resources include FSSAI food business search, FSSAI laboratory listings and the APEDA exporter directory.

## Verification policy

Public source review is not independent verification of a business's ownership, current registration, certifications, accreditation, capacity, current stock or willingness to transact on FoodZeno. Do not label these references as verified merchants. Do not assign fake star ratings, indicative prices or guaranteed delivery times. Merchant onboarding and authorization remain in the existing platform workflow.

## Release verification

1. Run unit, lint, typecheck, production build and database regression checks.
2. Run the Playwright discovery suite for each category and locale.
3. Verify at 320, 360, 768 and 1440 pixels, with no horizontal overflow.
4. Verify unknown business and guide routes return 404.
5. Verify external business references link to public websites and cannot submit an in-platform RFQ.
6. Verify private-label login continuation with a signed-in test organisation.
7. Confirm actual production listings and successful authenticated request submission with approved test data.
8. Check mobile Lighthouse and actual photo loading before claiming a measured performance score.

The public directory is a curated, dated snapshot. Review the sources and update or remove stale entries before using the list as a procurement reference. No automatic crawler, data feed, approval or scheduled refresh is implied.

## Additional source-backed businesses (2026-12-03)

- Jain Farm Fresh: https://www.jainfarmfresh.com/contact and https://www.jainfarmfresh.com/products/dehydrated-vegetables
- Paharpur 3P: https://paharpur3p.com/contact-us and https://www.paharpur3p.com/manufacturing/
- Qoot Food: https://www.qoot.food/contract-manufacturing/ and https://www.qoot.food/contact/
- CRN Foods: https://www.crnfoods.com/
- Arjava Nutrition: https://www.indiamart.com/arjavanutrition/profile.html and https://9grams.in/pages/about-arjava-nutrition (internal provenance)
- Vimta Labs: https://vimta.com/industries/food/food-testing/
- AllFresh: https://allfreshsupply.com/
- Hyperpure: https://www.eternal.com/our-businesses/hyperpure/ and https://www.hyperpure.com/

Contact information is published only when backed by a business source. Current stock and willingness to transact remain unconfirmed.
