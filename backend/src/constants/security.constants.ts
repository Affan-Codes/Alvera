export const SECURITY_HEADERS = {
  CORRELATION_ID: 'X-Correlation-ID',
  IDEMPOTENCY_KEY: 'Idempotency-Key',
  RAZORPAY_SIGNATURE: 'x-razorpay-signature',
  SHIPROCKET_SIGNATURE: 'x-shiprocket-signature',
  SHIPROCKET_API_KEY: 'x-api-key',
} as const;

export const RATE_LIMIT_BUCKET = {
  AUTH: 'auth',
  OTP: 'otp',
  ADMIN: 'admin',
  WEBHOOK: 'webhook',
} as const;
