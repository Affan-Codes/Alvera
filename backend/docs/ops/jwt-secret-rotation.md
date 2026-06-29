# JWT Secret Rotation Runbook

## Goal
Rotate `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` without prolonged downtime.

## Steps
1. Provision new secrets in managed secret store.
2. Deploy app with dual-verification support if available.
3. Force refresh-token revocation window for old keys.
4. Restart instances in rolling mode.
5. Validate auth flows and monitor 401 spike.

## Emergency Revocation
1. Revoke all refresh tokens.
2. Rotate both secrets immediately.
3. Require re-authentication for all sessions.
