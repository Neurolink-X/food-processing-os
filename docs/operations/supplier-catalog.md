# Supplier evidence and ingredient listings

An organisation owner submits an issuer, registration or document reference and a validity date after internal approval of the current supplier, manufacturer or farmer/FPO business profile. A designated platform reviewer checks the source independently and records the decision with a note. The system records the reviewer, timestamp and an audit event. A reviewer who belongs to that organisation cannot decide its evidence.

An owner or profile manager creates bulk ingredient drafts. An owner sets or clears publication. The public catalog shows published records only while the current profile revision has an internal approval and at least one approved, unexpired evidence record. Validity includes the specified final day in Asia/Kolkata. Expiry, revocation of the last eligible record or a profile revision change removes the listing from public results. Approval of replacement evidence can restore it if publication is still enabled. Public responses contain listing details and supplier display name. Evidence is private.

The current workflow records evidence metadata and a manual reviewer decision. Document storage, category-specific requirements, issuing-authority integrations, independent catalog moderation, master products and search/pagination are later capabilities. The public view is limited to the latest 50 eligible listings and uses kilogram quantities and INR per kilogram.

Run `supabase/tests/supplier_catalog.sql` against the Food Processing OS schema. Its synthetic fixtures roll back.
