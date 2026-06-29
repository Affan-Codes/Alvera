# Payment Mismatch Runbook

## Trigger
- Order stuck in `PENDING_PAYMENT` while provider shows captured.
- Refund status differs between provider and backend.

## Steps
1. Query payment by `providerOrderId`.
2. Compare provider status from Razorpay dashboard/API.
3. Execute `POST /api/v1/admin/reconcile/payments`.
4. If mismatch persists, manually patch only through audited admin tooling.
5. Confirm `AuditEvent` entry exists for every manual correction.

## Prevention Checks
- Verify idempotency middleware active on payment endpoints.
- Verify webhook signature and replay-window checks are passing.
