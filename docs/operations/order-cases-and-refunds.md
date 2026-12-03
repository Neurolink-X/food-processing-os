# Order exceptions and refunds

The buyer owner opens a case from the purchase order. Delay and general issues can be reported on an issued order. Damage and short delivery require a recorded shipment. A recall case requires an order recall notice. The case is visible only to the two organisations on the order.

A supplier owner records a resolution without refund, a decline or a refund approval with a note. Refund approvals require confirmed incoming bank credit for that order. The sum of previously approved, sent, confirmed and disputed refunds plus the new amount cannot exceed the reconciled credit. The approval serializes on the supplier organisation lock.

The supplier sends an approved refund outside the application and records its exact amount and outgoing bank reference. The buyer independently confirms the credited amount or records a discrepancy. A disputed refund stays committed against the order. Reconciliation records can be reviewed by both participants. The application does not initiate bank payments, release stock or return goods as part of a refund.

Run `supabase/tests/order_cases_and_refunds.sql` against the migrated database. It covers tenant privacy, independent approvals, duplicate references, exact credited amounts, retry behavior, and cumulative refund limits. Provider verification, dispute resolution, return logistics, invoicing and credit notes remain release work.
