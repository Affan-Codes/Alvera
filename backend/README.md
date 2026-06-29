# AayeshaCollections Backend (TypeScript, MongoDB, Express)

## Run
1. Copy `.env.example` to `.env` and fill secrets.
2. Install dependencies: `npm install`
3. Dev server: `npm run dev`
4. Build: `npm run build`
5. Start built app: `npm run start`

## Deployment Notes
- `CORS_ORIGIN` is the primary browser origin.
- `CORS_EXTRA_ORIGINS` accepts a comma-separated list of additional allowed origins for staged or split-domain deployments.
- `TRUST_PROXY_HOPS` defaults to `1`. Increase it only when the app is deployed behind more than one trusted proxy hop.
- Shiprocket webhooks can be verified with the documented `x-api-key` header via `SHIPROCKET_WEBHOOK_API_KEY`.
- `SHIPROCKET_WEBHOOK_SECRET` is kept as an optional legacy compatibility path for older signature-based webhook setups.

## API Base
- `/api/v1`

## Required Idempotency Headers
- `POST /api/v1/orders`
- `POST /api/v1/payments/razorpay/order`
- `POST /api/v1/payments/verify`
- `POST /api/v1/refunds/:orderId`

## Review APIs
- `GET /api/v1/products/:productId/reviews` (public, approved-only)
- `POST /api/v1/products/:productId/reviews` (authenticated, delivered-buyer only)
- `GET /api/v1/reviews/pending` (admin)
- `PATCH /api/v1/reviews/:reviewId/moderate` (admin, approve/reject)

## Health
- Liveness: `GET /health`
- Readiness: `GET /health/ready`

## Operations Docs
- Runbooks: `docs/runbooks/`
- SLO/alerts: `docs/observability/`
- Backup/retention/security ops: `docs/ops/`
