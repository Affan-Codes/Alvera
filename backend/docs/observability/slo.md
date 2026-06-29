# Service Level Objectives

## API Latency (p95)
- Read endpoints: < 300ms
- Checkout/payment verify: < 800ms (excluding provider latency)

## Availability
- API availability target: 99.9%
- Webhook processing success: >= 99.5%

## Error Budgets
- 5xx budget: 0.1% monthly
- Payment verification failures budget: 0.5% monthly
