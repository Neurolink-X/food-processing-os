# Farm intake, processing and recalls

In the supplier workspace, open **Batch stock** and then **Batch traceability**. Select a batch to see its recorded origin, direct input lots, downstream outputs and affected orders.

- Owners and profile managers can attach a farm, grower or FPO name, origin location, source or weighment reference and actual receipt date to an existing intake lot. The source is recorded by the supplier. Independent farm verification and dedicated farmer onboarding are separate workflows.
- A processing run takes up to twelve traceable, released input lots from the same organisation and records a new output batch. Inputs are debited from the stock balance atomically, excluding stock already reserved or dispatched. The first version supports same-mass or reduced-mass runs. It enforces the earliest input best-before date for the output. The output starts on hold and requires quality release.
- An owner can recall a batch using a buyer-facing reason. The database holds the batch and its downstream outputs, withdraws active releases, blocks re-release, and writes order notices based on current reservations and recorded shipments. A supplier can navigate from an impacted batch to the associated orders. Buyers see affected batch references and the notice on their own order. Detailed farm and manufacturing records stay supplier-scoped.
- The application records notices in-app. External notifications, acknowledgement, recall closure and assigned follow-up tasks remain pending. Where an affected order is still awaiting shipment, its allocation must be released and re-reserved against eligible replacement stock.

Run `supabase/tests/farm_processing_traceability.sql` in the project database. It uses rolled-back fixtures to verify multi-input processing, stock consumption, output holds, multi-generation recall, no re-release, shipment impact and tenant privacy.

## Buyer acknowledgement
An affected buyer owner or manager may acknowledge the notice with a short note visible to the supplier. The first timestamp and note are immutable; exact retries return the same timestamp. Acknowledgement never releases stock, confirms safety, resolves the recall or substitutes for required external notifications. Affected-order authorization and audit records are enforced by the database. Record physical isolation and corrective action separately.
