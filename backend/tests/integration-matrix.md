# Integration Test Matrix (Go-Live)

1. Duplicate checkout with same idempotency key returns identical response snapshot.
2. Concurrent payment verify on low stock never creates negative inventory.
3. Razorpay signature mismatch is rejected and audited.
4. Duplicate Razorpay webhook event is idempotent no-op.
5. Out-of-order shipment webhook does not break order state machine.
6. Repeated refund request for same order is idempotent and safe.
7. Reconciliation repairs missed payment/shipment state drift.
8. Refresh token replay revokes active refresh sessions.
9. OTP brute-force lockout triggers after max attempts.
10. Provider timeout path leaves order/payment in non-committed safe state.
