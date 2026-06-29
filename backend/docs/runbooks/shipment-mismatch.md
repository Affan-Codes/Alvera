# Shipment Mismatch Runbook

## Trigger
- Shipment status in DB differs from Shiprocket panel.
- Orders remain in `PROCESSING` with paid payment.

## Steps
1. Verify Shiprocket webhook signatures and payload freshness.
2. Run `POST /api/v1/admin/reconcile/shipments`.
3. Validate `Shipment.lastSyncedAt` updates.
4. For stuck orders, re-run shipment creation only if shipment is `PENDING`.
5. Verify order state transition legality after correction.
