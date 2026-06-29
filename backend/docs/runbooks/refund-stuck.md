# Refund Stuck Runbook

## Trigger
- Refund remains `PENDING` for more than SLA.
- Provider refund exists but local refund not `PROCESSED`.

## Steps
1. Fetch refund by `orderId` and `paymentId`.
2. Check Razorpay refund status.
3. If provider processed, patch refund/payment/order statuses in one DB transaction.
4. Verify inventory restock occurred.
5. Write manual `AuditEvent` if any correction was manual.
