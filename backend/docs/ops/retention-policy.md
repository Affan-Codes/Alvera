# Data Retention Policy (MVP)

## Collections
- `PhoneOtp`: TTL index on `expiresAt`, auto-purge after expiry.
- `WebhookEvent`: keep 90 days; archive before purge.
- `AuditEvent`: keep 365 days minimum.
- `RefreshToken`: keep active + revoked for 30 days.
- `IdempotencyRecord`: TTL via `expiresAt` (default 24h).

## Security
- PII fields must remain redacted in logs.
- Secrets are never stored in persistent logs.
