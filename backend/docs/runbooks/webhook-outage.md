# Webhook Outage Runbook

## Trigger
- Spike in webhook `FAILED` or `DEAD_LETTER` states.
- Payment state drift between provider and internal DB.

## Immediate Actions
1. Check `/health/ready` and DB health.
2. Verify webhook signature secrets are unchanged.
3. Inspect `WebhookEvent` entries with `status=FAILED|DEAD_LETTER`.
4. Run reconciliation:
   - `POST /api/v1/admin/reconcile/payments`
   - `POST /api/v1/admin/reconcile/shipments`

## Recovery
1. Replay failed events from provider dashboard if available.
2. Keep reconciliation running every 5 minutes until drift is zero.
3. Move dead letters back to `FAILED` after root-cause fix.

## Exit Criteria
- No `DEAD_LETTER` growth for 30 minutes.
- Reconciliation returns `failed=0` and drift resolved.
